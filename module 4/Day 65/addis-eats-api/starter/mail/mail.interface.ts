// Starter stub — Day 65 Mailer Interface
export const MAILER = Symbol('MAILER');

export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
}

export interface MailerService {
  send(input: SendMailInput): Promise<void>;
}
