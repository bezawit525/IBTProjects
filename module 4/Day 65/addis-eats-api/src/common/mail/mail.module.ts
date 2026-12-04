import { Global, Module } from '@nestjs/common';
import { BrokenMailerService } from './broken-mailer.service.js';
import { ConsoleMailerService } from './console-mailer.service.js';
import { MAILER } from './mail.interface.js';
import { SmtpMailerService } from './smtp-mailer.service.js';

@Global()
@Module({
  providers: [
    ConsoleMailerService,
    SmtpMailerService,
    BrokenMailerService,
    {
      provide: MAILER,
      useFactory: (
        consoleMailer: ConsoleMailerService,
        smtpMailer: SmtpMailerService,
        brokenMailer: BrokenMailerService,
      ) => {
        if (process.env.MAIL_DRIVER === 'broken') {
          return brokenMailer;
        }
        return process.env.NODE_ENV === 'production'
          ? smtpMailer
          : consoleMailer;
      },
      inject: [ConsoleMailerService, SmtpMailerService, BrokenMailerService],
    },
  ],
  exports: [MAILER],
})
export class MailModule {}
