import { Injectable } from '@nestjs/common';
import type { MailerService, SendMailInput } from './mail.interface.js';

@Injectable()
export class BrokenMailerService implements MailerService {
  async send(_input: SendMailInput): Promise<void> {
    throw new Error('Mail provider outage (simulated broken mailer)');
  }
}
