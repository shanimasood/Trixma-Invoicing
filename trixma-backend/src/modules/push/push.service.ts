import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RegisterPushTokenDto } from './dto/register-push-token.dto';

interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(private prisma: PrismaService) {}

  // Idempotent register: same token re-posted just bumps lastUsedAt. If the
  // token was previously associated with a different user (signed-out and
  // signed-in on the same device), the row gets reassigned.
  async register(userId: string, dto: RegisterPushTokenDto) {
    const existing = await this.prisma.pushToken.findUnique({
      where: { token: dto.token },
    });
    if (existing) {
      return this.prisma.pushToken.update({
        where: { token: dto.token },
        data: {
          userId,
          deviceName: dto.deviceName,
          platform: dto.platform,
          lastUsedAt: new Date(),
        },
      });
    }
    return this.prisma.pushToken.create({
      data: {
        userId,
        token: dto.token,
        deviceName: dto.deviceName,
        platform: dto.platform,
      },
    });
  }

  async unregister(userId: string, token: string) {
    await this.prisma.pushToken.deleteMany({ where: { userId, token } });
    return { ok: true };
  }

  // Fire-and-forget. Sends a single notification to all of the user's tokens
  // via the Expo push API. Failed tokens are logged but not removed (Expo's
  // delivery API returns "ticket" IDs; full receipt-checking + cleanup is a
  // future improvement — see DeviceNotRegistered handling).
  dispatch(userId: string, payload: PushPayload): void {
    this.dispatchInternal(userId, payload).catch((err) =>
      this.logger.warn(`Push dispatch failed: ${(err as Error).message}`),
    );
  }

  private async dispatchInternal(userId: string, payload: PushPayload) {
    const tokens = await this.prisma.pushToken.findMany({
      where: { userId },
      select: { token: true },
    });
    if (tokens.length === 0) return;

    const messages = tokens.map((t) => ({
      to: t.token,
      sound: 'default',
      title: payload.title,
      body: payload.body,
      data: payload.data ?? {},
    }));

    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'accept-encoding': 'gzip, deflate',
        },
        body: JSON.stringify(messages),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        this.logger.warn(`Expo push HTTP ${res.status}: ${await res.text()}`);
      }
    } catch (err) {
      this.logger.warn(`Expo push request failed: ${(err as Error).message}`);
    }
  }
}
