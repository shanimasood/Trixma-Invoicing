import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { UsersService } from '../users/users.service';
import { PrismaService } from '../../prisma/prisma.service';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';

// Refresh tokens are valid for 30 days. The mobile app silently swaps the
// short-lived access token using the refresh token; only when this expires
// (or is revoked) does the user have to re-enter credentials.
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private users: UsersService,
    private jwt: JwtService,
    private prisma: PrismaService,
  ) {}

  async signup(dto: SignupDto) {
    const existing = await this.users.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const hash = await bcrypt.hash(dto.password, 10);
    const user = await this.users.create({
      name: dto.name,
      email: dto.email,
      password: hash,
    });

    const refresh_token = await this.issueRefreshToken(user.id);
    return {
      user,
      access_token: this.signToken(user.id, user.email),
      refresh_token,
    };
  }

  async login(dto: LoginDto) {
    const user = await this.users.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const { password, ...safe } = user;
    const refresh_token = await this.issueRefreshToken(user.id);
    return {
      user: safe,
      access_token: this.signToken(user.id, user.email),
      refresh_token,
    };
  }

  // Rotation: every refresh consumes the presented token (delete) and issues
  // a brand-new pair. A leaked refresh token works exactly once before the
  // legitimate user's next refresh invalidates it (DB miss → 401).
  async refresh(presented: string) {
    if (!presented) throw new UnauthorizedException('No refresh token');
    const hashed = this.hashRefresh(presented);

    const row = await this.prisma.refreshToken.findUnique({
      where: { hashedToken: hashed },
      include: { user: true },
    });
    if (!row) throw new UnauthorizedException('Refresh token invalid');
    if (row.expiresAt.getTime() < Date.now()) {
      await this.prisma.refreshToken.delete({ where: { id: row.id } }).catch(() => undefined);
      throw new UnauthorizedException('Refresh token expired');
    }

    await this.prisma.refreshToken.delete({ where: { id: row.id } });
    const refresh_token = await this.issueRefreshToken(row.userId);
    return {
      access_token: this.signToken(row.userId, row.user.email),
      refresh_token,
    };
  }

  // Sign-out: best-effort delete. If the token is already gone (rotated,
  // expired, or never existed) we still return ok so the client wipes locally.
  async logout(presented: string | undefined) {
    if (!presented) return { ok: true };
    const hashed = this.hashRefresh(presented);
    await this.prisma.refreshToken
      .delete({ where: { hashedToken: hashed } })
      .catch(() => undefined);
    return { ok: true };
  }

  private async issueRefreshToken(userId: string): Promise<string> {
    const plaintext = randomBytes(48).toString('base64url');
    const hashedToken = this.hashRefresh(plaintext);
    await this.prisma.refreshToken.create({
      data: {
        userId,
        hashedToken,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
    });
    return plaintext;
  }

  private hashRefresh(plaintext: string): string {
    return createHash('sha256').update(plaintext).digest('hex');
  }

  private signToken(sub: string, email: string) {
    return this.jwt.sign({ sub, email });
  }
}
