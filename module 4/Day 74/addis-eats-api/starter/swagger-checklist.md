# Swagger / OpenAPI Completeness Checklist (Day 74)

- [ ] Every controller uses `@ApiTags(...)` registered in `DocumentBuilder`.
- [ ] Every protected route declares `@ApiBearerAuth()` and `@ApiUnauthorizedResponse` / `@ApiForbiddenResponse`.
- [ ] Every endpoint has `@ApiOperation({ summary })` and typed `@ApiOkResponse({ type })` or `@ApiCreatedResponse({ type })`.
- [ ] Every DTO field has `@ApiProperty` or `@ApiPropertyOptional` with concrete `example`.
- [ ] `npm run docs:export` writes `openapi.json` and exits cleanly without listening on a TCP port.
- [ ] `openapi.json` matches every route in `DESIGN.md` Section 3.
