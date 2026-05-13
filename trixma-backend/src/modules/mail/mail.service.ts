import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{ filename: string; content: Buffer; contentType?: string }>;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(private readonly config: ConfigService) {
    const host = config.get<string>('SMTP_HOST');
    const port = parseInt(config.get<string>('SMTP_PORT') ?? '', 10);
    const user = config.get<string>('SMTP_USER');
    const pass = config.get<string>('SMTP_PASS');

    if (!host || !port || !user || !pass) {
      this.logger.warn(
        'SMTP not configured (SMTP_HOST/PORT/USER/PASS missing). The "Send invoice" feature will return an error until configured.',
      );
      return;
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: config.get<string>('SMTP_SECURE') === 'true',
      auth: { user, pass },
    });
  }

  isConfigured(): boolean {
    return this.transporter !== null;
  }

  async send(input: SendMailInput): Promise<{ messageId: string }> {
    if (!this.transporter) {
      throw new ServiceUnavailableException(
        'Email is not configured on this server. Add SMTP_HOST/PORT/USER/PASS and EMAIL_FROM to .env, then restart.',
      );
    }
    const from =
      this.config.get<string>('EMAIL_FROM') ?? this.config.get<string>('SMTP_USER');

    const info = await this.transporter.sendMail({
      from,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      attachments: input.attachments,
    });
    this.logger.log(`Mail sent to ${input.to} (id=${info.messageId})`);
    return { messageId: info.messageId };
  }
}
