import { Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { API_TOKEN_PREFIX } from './api-token.strategy';
import { CreateApiTokenDto } from './dto/create-api-token.dto';

@Injectable()
export class ApiTokensService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // Returns the plaintext token ONCE — the caller MUST surface it to the user
  // immediately; we only store its SHA-256 hash.
  async create(userId: string, dto: CreateApiTokenDto) {
    const plaintext = `${API_TOKEN_PREFIX}${randomBytes(24).toString('base64url')}`;
    const hashedToken = createHash('sha256').update(plaintext).digest('hex');
    const last4 = plaintext.slice(-4);
    const expiresAt = dto.expiresInDays
      ? new Date(Date.now() + dto.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

    const row = await this.prisma.apiToken.create({
      data: { userId, name: dto.name, hashedToken, last4, expiresAt },
      select: {
        id: true,
        name: true,
        last4: true,
        expiresAt: true,
        createdAt: true,
      },
    });
    this.audit.record({
      userId,
      entity: 'api_token',
      entityId: row.id,
      action: 'created',
      payload: { name: row.name },
    });
    return { ...row, token: plaintext };
  }

  list(userId: string) {
    return this.prisma.apiToken.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        last4: true,
        expiresAt: true,
        lastUsedAt: true,
        revokedAt: true,
        createdAt: true,
      },
    });
  }

  async revoke(userId: string, id: string) {
    const token = await this.prisma.apiToken.findFirst({
      where: { id, userId },
    });
    if (!token) throw new NotFoundException('Token not found');
    if (token.revokedAt) return { id, alreadyRevoked: true };
    await this.prisma.apiToken.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
    this.audit.record({
      userId,
      entity: 'api_token',
      entityId: id,
      action: 'revoked',
      payload: { name: token.name },
    });
    return { id, alreadyRevoked: false };
  }
}
