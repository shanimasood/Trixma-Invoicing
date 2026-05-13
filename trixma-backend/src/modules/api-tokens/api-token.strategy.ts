import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-custom';
import { createHash } from 'crypto';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';

// API tokens always start with this prefix so we can route Bearer headers
// between the JWT and the API-token strategies cheaply.
export const API_TOKEN_PREFIX = 'trx_';

@Injectable()
export class ApiTokenStrategy extends PassportStrategy(Strategy, 'api-token') {
  constructor(private prisma: PrismaService) {
    super();
  }

  // passport-custom calls validate(req) — we extract the bearer ourselves.
  async validate(req: Request) {
    const auth = req.headers['authorization'];
    if (!auth?.startsWith('Bearer ')) throw new UnauthorizedException();
    const raw = auth.slice('Bearer '.length).trim();
    if (!raw.startsWith(API_TOKEN_PREFIX)) {
      // Not our prefix — let the JWT strategy handle it.
      throw new UnauthorizedException();
    }

    const hash = createHash('sha256').update(raw).digest('hex');
    const token = await this.prisma.apiToken.findUnique({
      where: { hashedToken: hash },
    });
    if (!token || token.revokedAt) throw new UnauthorizedException();
    if (token.expiresAt && token.expiresAt < new Date()) {
      throw new UnauthorizedException();
    }

    // Touch lastUsedAt without blocking the request.
    this.prisma.apiToken
      .update({ where: { id: token.id }, data: { lastUsedAt: new Date() } })
      .catch(() => {});

    // Shape mirrors the JWT strategy's user object so downstream `user.id` works.
    return { id: token.userId };
  }
}
