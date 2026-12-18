import { Global, Module } from '@nestjs/common';
import { ConfigService } from '../config.service.js';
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
        config: ConfigService,
        consoleMailer: ConsoleMailerService,
        smtpMailer: SmtpMailerService,
        brokenMailer: BrokenMailerService,
      ) => {
        if (config.get('MAIL_DRIVER') === 'broken') {
          return brokenMailer;
        }
        return config.get('NODE_ENV') === 'production'
          ? smtpMailer
          : consoleMailer;
      },
      inject: [
        ConfigService,
        ConsoleMailerService,
        SmtpMailerService,
        BrokenMailerService,
      ],
    },
  ],
  exports: [MAILER],
})
export class MailModule {}
