import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'crypto';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../mail/mail.service';

@Injectable()
export class PortalService {
  private readonly logger = new Logger(PortalService.name);

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private mail: MailService,
    private config: ConfigService,
  ) {}

  // Owner-side action: enable the portal for this client and email them a
  // setup link. Idempotent — calling twice rotates the invite token.
  async sendInvitation(userId: string, clientId: string) {
    const client = await this.prisma.client.findFirst({
      where: { id: clientId, userId },
      include: { user: { select: { name: true, brandColor: true } } },
    });
    if (!client) throw new NotFoundException('Client not found');
    if (!client.email) {
      throw new BadRequestException(
        'This client has no email on file. Add one in the client form before inviting them.',
      );
    }

    const token = randomBytes(24).toString('base64url');
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h
    await this.prisma.client.update({
      where: { id: clientId },
      data: {
        portalEnabled: true,
        portalInviteToken: token,
        portalInviteExpires: expires,
      },
    });

    const baseUrl = (this.config.get<string>('PUBLIC_BASE_URL') ?? 'http://localhost:3000').replace(/\/$/, '');
    const setupUrl = `${baseUrl}/portal/setup/${token}`;

    await this.mail.send({
      to: client.email,
      subject: `${client.user.name} invited you to view your invoices online`,
      html: this.renderInviteEmail({
        clientName: client.name,
        senderName: client.user.name,
        setupUrl,
        brandColor: client.user.brandColor,
      }),
      text:
        `Hi ${client.name.split(' ')[0]},\n\n` +
        `${client.user.name} has invited you to a private invoice portal where you can see all your invoices in one place.\n\n` +
        `Set up your password here (link expires in 24 hours):\n${setupUrl}\n`,
    });

    return { ok: true, setupUrl };
  }

  async disable(userId: string, clientId: string) {
    const client = await this.prisma.client.findFirst({
      where: { id: clientId, userId },
      select: { id: true },
    });
    if (!client) throw new NotFoundException('Client not found');
    await this.prisma.client.update({
      where: { id: clientId },
      data: {
        portalEnabled: false,
        portalPasswordHash: null,
        portalInviteToken: null,
        portalInviteExpires: null,
      },
    });
    return { ok: true };
  }

  // Setup flow: client clicks the email link → we look up the token, show form,
  // accept the password, hash it, clear the token.
  async findByInviteToken(token: string) {
    const client = await this.prisma.client.findUnique({
      where: { portalInviteToken: token },
      select: {
        id: true,
        name: true,
        email: true,
        portalInviteExpires: true,
      },
    });
    if (!client) return null;
    if (client.portalInviteExpires && client.portalInviteExpires < new Date()) {
      return null;
    }
    return client;
  }

  async completeSetup(token: string, password: string) {
    const client = await this.findByInviteToken(token);
    if (!client) {
      throw new BadRequestException('Invitation expired or invalid. Ask for a new one.');
    }
    if (password.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters.');
    }
    const hash = await bcrypt.hash(password, 10);
    await this.prisma.client.update({
      where: { id: client.id },
      data: {
        portalPasswordHash: hash,
        portalInviteToken: null,
        portalInviteExpires: null,
      },
    });
    return client.id;
  }

  // Returns a JWT (string) on success, throws Unauthorized on failure.
  async login(email: string, password: string) {
    const normalized = email.trim().toLowerCase();
    // Multiple clients can share an email across different users — pick any
    // that match where the portal is set up. In practice clients almost never
    // collide on email; if they do, the first match still validates by password.
    const candidate = await this.prisma.client.findFirst({
      where: {
        email: { equals: normalized, mode: 'insensitive' },
        portalEnabled: true,
        portalPasswordHash: { not: null },
      },
    });
    if (!candidate || !candidate.portalPasswordHash) {
      throw new UnauthorizedException('Invalid email or password.');
    }
    const ok = await bcrypt.compare(password, candidate.portalPasswordHash);
    if (!ok) throw new UnauthorizedException('Invalid email or password.');

    await this.prisma.client.update({
      where: { id: candidate.id },
      data: { portalLastLoginAt: new Date() },
    });

    return this.jwt.signAsync({ sub: candidate.id, type: 'portal' }, { expiresIn: '7d' });
  }

  // Data fetchers used by the portal HTML controller.
  listClientInvoices(clientId: string) {
    return this.prisma.invoice.findMany({
      where: {
        clientId,
        status: { not: 'draft' }, // clients shouldn't see WIP
        documentType: 'invoice', // estimates/credit notes hidden in v1
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getClientInvoice(clientId: string, invoiceId: string) {
    return this.prisma.invoice.findFirst({
      where: {
        id: invoiceId,
        clientId,
        status: { not: 'draft' },
        documentType: 'invoice',
      },
      include: {
        items: { orderBy: { position: 'asc' } },
        client: { select: { id: true, name: true, email: true } },
        user: {
          select: {
            name: true,
            email: true,
            currency: true,
            logoUrl: true,
            brandColor: true,
          },
        },
      },
    });
  }

  private renderInviteEmail(p: {
    clientName: string;
    senderName: string;
    setupUrl: string;
    brandColor: string | null;
  }): string {
    const accent = p.brandColor && /^#?[0-9A-Fa-f]{6}$/.test(p.brandColor)
      ? (p.brandColor.startsWith('#') ? p.brandColor : `#${p.brandColor}`)
      : '#1976d2';
    return `<!doctype html>
<html><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f5f5f7;margin:0;padding:24px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.05);">
    <div style="background:${accent};padding:20px 24px;color:#fff;">
      <div style="font-size:14px;opacity:0.9;letter-spacing:0.5px;">CLIENT PORTAL</div>
      <div style="font-size:22px;font-weight:700;margin-top:4px;">You're invited</div>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 16px 0;">Hi ${p.clientName.split(' ')[0]},</p>
      <p style="margin:0 0 16px 0;color:#333;"><strong>${p.senderName}</strong> has set up a private portal where you can see all your invoices in one place.</p>
      <p style="margin:0 0 16px 0;color:#333;">Set up your password below (link expires in 24 hours).</p>
      <div style="margin:24px 0;text-align:center;">
        <a href="${p.setupUrl}" style="display:inline-block;background:${accent};color:#fff;text-decoration:none;padding:12px 24px;border-radius:6px;font-weight:600;">Set password</a>
      </div>
      <p style="margin:24px 0 0 0;color:#999;font-size:12px;">If the button doesn't work, copy this URL: ${p.setupUrl}</p>
    </div>
  </div>
</body></html>`;
  }
}
