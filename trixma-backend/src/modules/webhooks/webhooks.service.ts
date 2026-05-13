import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { createHmac, randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateWebhookDto } from './dto/create-webhook.dto';
import { UpdateWebhookDto } from './dto/update-webhook.dto';

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  list(userId: string) {
    return this.prisma.webhook.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(userId: string, dto: CreateWebhookDto) {
    const secret = randomBytes(24).toString('base64url');
    const created = await this.prisma.webhook.create({
      data: {
        userId,
        name: dto.name,
        url: dto.url,
        events: dto.events,
        secret,
        active: dto.active ?? true,
      },
    });
    this.audit.record({
      userId,
      entity: 'webhook',
      entityId: created.id,
      action: 'created',
      payload: { name: created.name, events: created.events },
    });
    return created;
  }

  async update(userId: string, id: string, dto: UpdateWebhookDto) {
    const existing = await this.prisma.webhook.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Webhook not found');
    const updated = await this.prisma.webhook.update({
      where: { id },
      data: dto,
    });
    this.audit.record({
      userId,
      entity: 'webhook',
      entityId: id,
      action: 'updated',
      payload: { changedFields: Object.keys(dto) },
    });
    return updated;
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.webhook.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Webhook not found');
    await this.prisma.webhook.delete({ where: { id } });
    this.audit.record({
      userId,
      entity: 'webhook',
      entityId: id,
      action: 'deleted',
      payload: { name: existing.name },
    });
    return { id };
  }

  // Fire-and-forget. Look up active webhooks subscribed to this event and POST
  // to each. v1 has no retries — failures are logged on the row's last_fire_*.
  // Callers MUST NOT await this from a critical path; we kick it off and return.
  dispatch(userId: string, event: string, payload: Record<string, unknown>): void {
    this.dispatchInternal(userId, event, payload).catch((err) =>
      this.logger.warn(`Webhook dispatch failed (${event}): ${(err as Error).message}`),
    );
  }

  private async dispatchInternal(userId: string, event: string, payload: Record<string, unknown>) {
    const hooks = await this.prisma.webhook.findMany({
      where: { userId, active: true, events: { has: event } },
    });
    if (hooks.length === 0) return;

    const body = JSON.stringify({
      event,
      occurredAt: new Date().toISOString(),
      data: payload,
    });

    for (const hook of hooks) {
      try {
        const sig = createHmac('sha256', hook.secret).update(body).digest('hex');
        const res = await fetch(hook.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'Trixma-Webhook/1.0',
            'X-Trixma-Event': event,
            'X-Trixma-Signature': `sha256=${sig}`,
          },
          body,
          // 10s timeout to prevent slow consumers from piling up.
          signal: AbortSignal.timeout(10_000),
        });
        await this.prisma.webhook.update({
          where: { id: hook.id },
          data: {
            lastFiredAt: new Date(),
            lastFireStatus: res.status,
            lastFireError: res.ok ? null : `HTTP ${res.status}`,
          },
        });
      } catch (err) {
        await this.prisma.webhook
          .update({
            where: { id: hook.id },
            data: {
              lastFiredAt: new Date(),
              lastFireStatus: 0,
              lastFireError: (err as Error).message.slice(0, 500),
            },
          })
          .catch(() => {});
      }
    }
  }
}
