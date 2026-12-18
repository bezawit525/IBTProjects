import { Injectable } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { ConfigService } from '../config.service.js';
import type { MailerService, SendMailInput } from './mail.interface.js';

@Injectable()
export class SmtpMailerService implements MailerService {
  private transport: Transporter | null = null;

  constructor(private readonly config: ConfigService) {}

  async send(input: SendMailInput): Promise<void> {
    const transport = this.getTransport();
    await transport.sendMail({
      from: this.config.getOrThrow('MAIL_FROM'),
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      headers: input.idempotencyKey
        ? { 'Idempotency-Key': input.idempotencyKey }
        : undefined,
    });
  }

  private getTransport(): Transporter {
    if (!this.transport) {
      this.transport = createTransport({
        host: this.config.getOrThrow('SMTP_HOST'),
        port: Number(this.config.getOrThrow('SMTP_PORT')),
        secure: true,
        auth: {
          user: this.config.getOrThrow('SMTP_USER'),
          pass: this.config.getOrThrow('SMTP_PASS'),
        },
      });
    }
    return this.transport;
  }
}
