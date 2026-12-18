# Addis Eats Notification Channel Decision (Day 65)

| Notification | Urgency | Channel | Why |
|---|---|---|---|
| Order confirmed | Low | Email, and in-app | A receipt to keep; nothing to act on |
| Order status changed | Medium | In-app, live | They are watching the screen (Day 66 WebSockets) |
| The rider is outside | High | SMS | They must act now, and may not have the app open |
| Restaurant: a new order | High | In-app, plus a sound | A kitchen tablet, always on |
| Payment failed | High | SMS and email | Money, and it needs a record |
| Password reset | Immediate | Email only | Must reach a verified address |

## Idempotency Key Specification

| Notification | Idempotency Key | Frequency |
|---|---|---|
| Order confirmed | `order-confirmed:<orderId>` | Once, ever |
| Status changed | `order-status:<orderId>:<status>` | Once per transition |
| Password reset | None | Every time asked |
