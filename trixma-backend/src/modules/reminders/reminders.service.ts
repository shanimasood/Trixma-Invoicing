import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InvoiceEventType, Prisma, ReminderKind } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { InvoicesService } from '../invoices/invoices.service';
import { localTodayAsUtcMidnight } from '../../common/dates';
import { CreateReminderDto } from './dto/create-reminder.dto';
import { UpdateReminderDto } from './dto/update-reminder.dto';

@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private prisma: PrismaService,
    private mail: MailService,
    private invoices: InvoicesService,
    private config: ConfigService,
  ) {}

  list(userId: string) {
    return this.prisma.reminderRule.findMany({
      where: { userId },
      orderBy: [{ kind: 'asc' }, { daysOffset: 'asc' }],
    });
  }

  create(userId: string, dto: CreateReminderDto) {
    return this.prisma.reminderRule.create({
      data: {
        userId,
        kind: dto.kind,
        daysOffset: dto.daysOffset,
        active: dto.active ?? true,
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateReminderDto) {
    const rule = await this.prisma.reminderRule.findFirst({ where: { id, userId } });
    if (!rule) throw new NotFoundException('Reminder rule not found');
    return this.prisma.reminderRule.update({ where: { id }, data: dto });
  }

  async remove(userId: string, id: string) {
    const rule = await this.prisma.reminderRule.findFirst({ where: { id, userId } });
    if (!rule) throw new NotFoundException('Reminder rule not found');
    await this.prisma.reminderRule.delete({ where: { id } });
    return { id };
  }

  // Daily cron: walk every active rule, find matching invoices that haven't
  // yet been reminded for that rule, and send. Quiet exit if email isn't set up.
  @Cron(CronExpression.EVERY_DAY_AT_2AM, { timeZone: process.env.TZ ?? 'UTC' })
  async runDue() {
    if (!this.mail.isConfigured()) {
      this.logger.warn('Reminders cron skipped: SMTP not configured.');
      return;
    }

    const today = localTodayAsUtcMidnight();

    const rules = await this.prisma.reminderRule.findMany({
      where: { active: true },
    });
    if (rules.length === 0) {
      this.logger.debug('Reminders cron: no active rules.');
      return;
    }

    let sent = 0;
    for (const rule of rules) {
      try {
        sent += await this.processRule(rule, today);
      } catch (err) {
        this.logger.error(
          `Reminder rule ${rule.id} failed: ${(err as Error).message}`,
        );
      }
    }
    this.logger.log(`Reminders cron: dispatched ${sent} reminder(s).`);
  }

  private async processRule(
    rule: { id: string; userId: string; kind: ReminderKind; daysOffset: number },
    today: Date,
  ): Promise<number> {
    const target = new Date(today);
    if (rule.kind === ReminderKind.before_due) {
      target.setUTCDate(target.getUTCDate() + rule.daysOffset);
    } else {
      target.setUTCDate(target.getUTCDate() - rule.daysOffset);
    }

    const candidates = await this.prisma.invoice.findMany({
      where: {
        userId: rule.userId,
        dueDate: target,
        status:
          rule.kind === ReminderKind.before_due
            ? { in: ['sent', 'viewed'] }
            : { in: ['sent', 'viewed', 'overdue'] },
      },
      include: {
        client: { select: { name: true, email: true } },
        user: { select: { name: true, brandColor: true } },
      },
    });

    let count = 0;
    for (const inv of candidates) {
      // Skip if we've already reminded for this rule+invoice pair.
      const already = await this.prisma.invoiceEvent.findFirst({
        where: {
          invoiceId: inv.id,
          type: InvoiceEventType.reminder_sent,
          payload: { path: ['ruleId'], equals: rule.id } as Prisma.JsonFilter,
        },
        select: { id: true },
      });
      if (already) continue;

      if (!inv.client.email) continue; // can't remind without an address

      const baseUrl = (this.config.get<string>('PUBLIC_BASE_URL') ?? 'http://localhost:3000').replace(/\/$/, '');
      const link = inv.publicToken
        ? `${baseUrl}/public/invoices/${inv.publicToken}`
        : null;

      const subject =
        rule.kind === ReminderKind.before_due
          ? `Reminder: invoice ${inv.invoiceNumber} due in ${rule.daysOffset} day(s)`
          : `Overdue: invoice ${inv.invoiceNumber} (${rule.daysOffset} day(s) past due)`;

      const html = this.renderReminderHtml({
        clientName: inv.client.name,
        senderName: inv.user.name,
        invoiceNumber: inv.invoiceNumber,
        kind: rule.kind,
        daysOffset: rule.daysOffset,
        link,
        brandColor: inv.user.brandColor,
      });

      try {
        await this.mail.send({
          to: inv.client.email,
          subject,
          html,
          text:
            `Hi ${inv.client.name.split(' ')[0]},\n\n` +
            `${subject}.\n` +
            (link ? `View it online: ${link}\n` : '') +
            `\nThanks,\n${inv.user.name}`,
        });

        await this.prisma.invoiceEvent.create({
          data: {
            invoiceId: inv.id,
            type: InvoiceEventType.reminder_sent,
            actor: 'system',
            payload: {
              ruleId: rule.id,
              kind: rule.kind,
              daysOffset: rule.daysOffset,
              to: inv.client.email,
            },
          },
        });
        count++;
      } catch (err) {
        this.logger.error(
          `Reminder send failed for invoice ${inv.id}: ${(err as Error).message}`,
        );
      }
    }
    return count;
  }

  private renderReminderHtml(p: {
    clientName: string;
    senderName: string;
    invoiceNumber: string;
    kind: ReminderKind;
    daysOffset: number;
    link: string | null;
    brandColor: string | null;
  }): string {
    const accent = p.brandColor && /^#?[0-9A-Fa-f]{6}$/.test(p.brandColor)
      ? (p.brandColor.startsWith('#') ? p.brandColor : `#${p.brandColor}`)
      : '#1976d2';
    const headline =
      p.kind === ReminderKind.before_due
        ? `Friendly reminder — your invoice is due in ${p.daysOffset} day(s).`
        : `This invoice is now ${p.daysOffset} day(s) past due.`;
    const cta = p.link
      ? `<div style="margin:24px 0;text-align:center;">
          <a href="${p.link}" style="display:inline-block;background:${accent};color:#fff;text-decoration:none;padding:12px 24px;border-radius:6px;font-weight:600;">View invoice</a>
        </div>`
      : '';
    return `<!doctype html>
<html><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f5f5f7;margin:0;padding:24px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.05);">
    <div style="background:${accent};padding:20px 24px;color:#fff;">
      <div style="font-size:14px;opacity:0.9;letter-spacing:0.5px;">REMINDER</div>
      <div style="font-size:22px;font-weight:700;margin-top:4px;">#${p.invoiceNumber}</div>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 16px 0;">Hi ${p.clientName.split(' ')[0]},</p>
      <p style="margin:0 0 16px 0;color:#333;">${headline}</p>
      ${cta}
      <p style="margin:24px 0 0 0;color:#999;font-size:12px;">— ${p.senderName}</p>
    </div>
  </div>
</body></html>`;
  }
}
