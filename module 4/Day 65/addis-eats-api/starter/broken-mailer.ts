import { Injectable } from '@nestjs/common';
import type { MailerService, SendMailInput } from '../src/common/mail/mail.interface.js';

@Injectable()
export class BrokenMailer implements MailerService {
  async send(_input: SendMailInput): Promise<void> {
    throw new Error('Simulated mail provider failure');
  }
}
