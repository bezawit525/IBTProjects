# Addis Eats API — Day 62: Authorization & Protected Routes

Day 62 builds on Day 61 by enforcing four roles (`customer`, `courier`, `restaurant`, `staff`), ownership and state policies (`OrderPolicy`, `DishPolicy`), collection filtering in `OrdersService`, and the 403/404 contract in `docs/api-standard.md`.

## Run & Test
```bash
npm run build
npm run lint
npm test
npm run test:e2e
```
