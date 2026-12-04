import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { ConfigService } from '../config.service.js';
import type { MailerService, SendMailInput } from './mail.interface.js';
import { maskEmail } from './mask-email.js';

@Injectable()
export class ConsoleMailerService implements MailerService {
  private counter = 0;

  constructor(
    private readonly logger: PinoLogger,
    private readonly config: ConfigService,
  ) {
    this.logger.setContext('Mail');
  }

  async send(input: SendMailInput): Promise<void> {
    const dir = resolve(this.config.get('MAIL_TMP_DIR') ?? './tmp/mail');
    await mkdir(dir, { recursive: true });
    this.counter += 1;
    const baseName = `${Date.now()}-${this.counter}`;
    await writeFile(join(dir, `${baseName}.html`), input.html, 'utf8');
    await writeFile(join(dir, `${baseName}.txt`), input.text, 'utf8');
    this.logger.info(
      {
        to: maskEmail(input.to),
        subject: input.subject,
        idempotencyKey: input.idempotencyKey,
      },
      'mail rendered to tmp/mail',
    );
  }
}
