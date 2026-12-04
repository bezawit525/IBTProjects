# Addis Eats API — Day 65: Email & Notifications

Day 65 adds transactional order confirmations through `MailerService` (`ConsoleMailerService` in dev, `SmtpMailerService` in production, `BrokenMailerService` for resilience testing), Handlebars HTML + plain-text templates with `formatEtb`, off-request-path dispatch with `.catch` error logging, idempotency keys (`order-confirmed:<orderId>`), and email masking.

## Run & Test
```bash
npm run build
npm run lint
npm test
npm run test:e2e
```
