import fs from 'node:fs';
import path from 'node:path';

const postmanDir = import.meta.dirname;
const fixturesDir = path.resolve(
  postmanDir,
  '../../addis-eats-api/starter/fixtures',
);

function reqItem(name, { method, url, headers = [], body, tests = [] }) {
  const isRoot = url.startsWith('{{rootUrl}}');
  const rawPath = url
    .replace('{{baseUrl}}/', '')
    .replace('{{rootUrl}}/', '');
  return {
    name,
    event: tests.length
      ? [
          {
            listen: 'test',
            script: {
              type: 'text/javascript',
              exec: tests,
            },
          },
        ]
      : [],
    request: {
      method,
      header: headers.map(([key, value]) => ({ key, value })),
      ...(body ? { body } : {}),
      url: {
        raw: url,
        host: [isRoot ? '{{rootUrl}}' : '{{baseUrl}}'],
        path: rawPath.split('/'),
      },
    },
  };
}

function jsonBody(obj) {
  return {
    mode: 'raw',
    raw: JSON.stringify(obj, null, 2),
    options: { raw: { language: 'json' } },
  };
}

function fileBody(fieldKey, fileName, contentType) {
  return {
    mode: 'formdata',
    formdata: [
      {
        key: fieldKey,
        type: 'file',
        src: path.join(fixturesDir, fileName),
        ...(contentType ? { contentType } : {}),
      },
    ],
  };
}

const collection = {
  info: {
    name: 'Addis Eats API — Module 4 (Days 60–65)',
    schema:
      'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    description:
      'End-to-end API test suite covering Day 60 (Logging, Request ID, Timeout & OpenAPI), Day 61 (JWT Auth), Day 62 (Authorization & Policies), Day 63 (API Security), Day 64 (File Uploads & Image Pipeline), and Day 65 (Email Notifications).',
  },
  item: [
    {
      name: 'Day 60 — Logging, OpenAPI & Request Correlation',
      item: [
        reqItem('TC-01: GET /docs-json (OpenAPI 3.0 spec & 408 timeout doc -> 200)', {
          method: 'GET',
          url: '{{rootUrl}}/docs-json',
          tests: [
            'pm.test("Status is 200", () => pm.response.to.have.status(200));',
            'const spec = pm.response.json();',
            'pm.test("OpenAPI 3.0 with bearerAuth", () => { pm.expect(spec.openapi).to.match(/^3\\./); pm.expect(spec.components.securitySchemes.bearer).to.exist; });',
            'pm.test("All operations have summaries & /orders/slow documents 408", () => { const missing = []; for (const [p, ops] of Object.entries(spec.paths)) { for (const [m, op] of Object.entries(ops)) { if (!op.summary) missing.push(m + " " + p); } } pm.expect(missing).to.eql([]); pm.expect(spec.paths["/api/v1/orders/slow"].get.responses["408"]).to.exist; });',
          ],
        }),
        reqItem('TC-02: GET /restaurants (Public + x-request-id echoed -> 200)', {
          method: 'GET',
          url: '{{baseUrl}}/restaurants',
          headers: [['x-request-id', 'day60-req-001']],
          tests: [
            'pm.test("Status is 200", () => pm.response.to.have.status(200));',
            'pm.test("x-request-id header echoed", () => pm.expect(pm.response.headers.get("x-request-id")).to.eql("day60-req-001"));',
            'pm.test("Returns array of restaurants", () => pm.expect(pm.response.json()).to.be.an("array").with.length.greaterThan(0));',
          ],
        }),
      ],
    },
    {
      name: 'Day 61 — Authentication (JWT) & Day 60 Timeout',
      item: [
        reqItem('TC-03: GET /orders (Protected without token -> 401)', {
          method: 'GET',
          url: '{{baseUrl}}/orders',
          tests: [
            'pm.test("Status is 401", () => pm.response.to.have.status(401));',
            'pm.test("Has 5-field error contract", () => { const b = pm.response.json(); pm.expect(b).to.have.keys(["statusCode","message","path","timestamp","requestId"]); });',
          ],
        }),
        reqItem('TC-04: POST /auth/register (New customer -> 201, no hash)', {
          method: 'POST',
          url: '{{baseUrl}}/auth/register',
          headers: [['Content-Type', 'application/json']],
          body: jsonBody({
            email: 'hana@example.et',
            password: 'StrongPassword123!',
          }),
          tests: [
            'pm.test("Status is 201", () => pm.response.to.have.status(201));',
            'pm.test("Excludes passwordHash and refreshHash", () => { const b = pm.response.json(); pm.expect(b.passwordHash).to.be.undefined; pm.expect(b.refreshHash).to.be.undefined; pm.expect(b.roles).to.eql(["customer"]); });',
          ],
        }),
        reqItem('TC-05: POST /auth/register (Duplicate email -> 409)', {
          method: 'POST',
          url: '{{baseUrl}}/auth/register',
          headers: [['Content-Type', 'application/json']],
          body: jsonBody({
            email: 'hana@example.et',
            password: 'StrongPassword123!',
          }),
          tests: [
            'pm.test("Status is 409", () => pm.response.to.have.status(409));',
          ],
        }),
        reqItem('TC-06: POST /auth/login (Almaz -> 200 + token pair)', {
          method: 'POST',
          url: '{{baseUrl}}/auth/login',
          headers: [['Content-Type', 'application/json']],
          body: jsonBody({
            email: 'almaz@example.et',
            password: 'password123',
          }),
          tests: [
            'pm.test("Status is 200", () => pm.response.to.have.status(200));',
            'const b = pm.response.json();',
            'pm.test("Returns accessToken and refreshToken", () => { pm.expect(b.accessToken).to.be.a("string"); pm.expect(b.refreshToken).to.be.a("string"); });',
            'pm.environment.set("almazToken", b.accessToken);',
            'pm.environment.set("almazRefresh", b.refreshToken);',
            'const parts = b.accessToken.split(".");',
            'const flipped = (parts[1][0] === "A" ? "B" : "A") + parts[1].slice(1);',
            'pm.environment.set("tamperedToken", parts[0] + "." + flipped + "." + parts[2]);',
          ],
        }),
        reqItem('TC-07: GET /auth/me (Authenticated req.user -> 200)', {
          method: 'GET',
          url: '{{baseUrl}}/auth/me',
          headers: [['Authorization', 'Bearer {{almazToken}}']],
          tests: [
            'pm.test("Status is 200", () => pm.response.to.have.status(200));',
            'pm.test("Returns Almaz req.user", () => { const b = pm.response.json(); pm.expect(b.id).to.eql(1); pm.expect(b.email).to.eql("almaz@example.et"); pm.expect(b.roles).to.eql(["customer"]); });',
          ],
        }),
        reqItem('TC-08: GET /orders (Tampered JWT payload -> 401)', {
          method: 'GET',
          url: '{{baseUrl}}/orders',
          headers: [['Authorization', 'Bearer {{tamperedToken}}']],
          tests: [
            'pm.test("Status is 401", () => pm.response.to.have.status(401));',
          ],
        }),
        reqItem('TC-09: POST /auth/refresh (Rotate token pair -> 200)', {
          method: 'POST',
          url: '{{baseUrl}}/auth/refresh',
          headers: [['Content-Type', 'application/json']],
          body: jsonBody({ refreshToken: '{{almazRefresh}}' }),
          tests: [
            'pm.test("Status is 200", () => pm.response.to.have.status(200));',
            'const b = pm.response.json();',
            'pm.environment.set("oldAlmazRefresh", pm.environment.get("almazRefresh"));',
            'pm.environment.set("almazToken", b.accessToken);',
            'pm.environment.set("almazRefresh", b.refreshToken);',
          ],
        }),
        reqItem('TC-10: POST /auth/refresh (Reuse old refresh token -> 401)', {
          method: 'POST',
          url: '{{baseUrl}}/auth/refresh',
          headers: [['Content-Type', 'application/json']],
          body: jsonBody({ refreshToken: '{{oldAlmazRefresh}}' }),
          tests: [
            'pm.test("Old refresh token rejected with 401", () => pm.response.to.have.status(401));',
          ],
        }),
        reqItem('TC-11: GET /orders/slow (Day 60 TimeoutInterceptor -> 408)', {
          method: 'GET',
          url: '{{baseUrl}}/orders/slow',
          headers: [
            ['Authorization', 'Bearer {{almazToken}}'],
            ['x-request-id', 'day60-timeout-001'],
          ],
          tests: [
            'pm.test("Status is 408 Request Timeout", () => pm.response.to.have.status(408));',
            'pm.test("5-field error echoes requestId", () => { const b = pm.response.json(); pm.expect(b).to.have.keys(["statusCode","message","path","timestamp","requestId"]); pm.expect(b.requestId).to.eql("day60-timeout-001"); });',
          ],
        }),
      ],
    },
    {
      name: 'Day 62 — Authorization & Policies',
      item: [
        reqItem('TC-12: POST /auth/login (Courier -> 200)', {
          method: 'POST',
          url: '{{baseUrl}}/auth/login',
          headers: [['Content-Type', 'application/json']],
          body: jsonBody({
            email: 'courier@addiseats.et',
            password: 'password123',
          }),
          tests: [
            'pm.test("Status is 200", () => pm.response.to.have.status(200));',
            'pm.environment.set("courierToken", pm.response.json().accessToken);',
          ],
        }),
        reqItem('TC-13: POST /auth/login (Restaurant -> 200)', {
          method: 'POST',
          url: '{{baseUrl}}/auth/login',
          headers: [['Content-Type', 'application/json']],
          body: jsonBody({
            email: 'restaurant@addiseats.et',
            password: 'password123',
          }),
          tests: [
            'pm.test("Status is 200", () => pm.response.to.have.status(200));',
            'pm.environment.set("restaurantToken", pm.response.json().accessToken);',
          ],
        }),
        reqItem('TC-14: POST /auth/login (Staff -> 200)', {
          method: 'POST',
          url: '{{baseUrl}}/auth/login',
          headers: [['Content-Type', 'application/json']],
          body: jsonBody({
            email: 'staff@addiseats.et',
            password: 'password123',
          }),
          tests: [
            'pm.test("Status is 200", () => pm.response.to.have.status(200));',
            'pm.environment.set("staffToken", pm.response.json().accessToken);',
          ],
        }),
        reqItem('TC-15: GET /orders (Almaz sees only her 2 orders -> 200)', {
          method: 'GET',
          url: '{{baseUrl}}/orders',
          headers: [['Authorization', 'Bearer {{almazToken}}']],
          tests: [
            'pm.test("Status is 200", () => pm.response.to.have.status(200));',
            'const list = pm.response.json();',
            'pm.test("Only Almaz orders returned", () => { pm.expect(list).to.have.lengthOf(2); pm.expect(list.every(o => o.customerId === 1)).to.be.true; });',
          ],
        }),
        reqItem('TC-16: GET /orders (Staff sees all 4 orders -> 200)', {
          method: 'GET',
          url: '{{baseUrl}}/orders',
          headers: [['Authorization', 'Bearer {{staffToken}}']],
          tests: [
            'pm.test("Status is 200", () => pm.response.to.have.status(200));',
            'pm.test("Staff sees all 4 seeded orders", () => pm.expect(pm.response.json()).to.have.lengthOf(4));',
          ],
        }),
        reqItem('TC-17: GET /orders/1 (Almaz reads own order -> 200)', {
          method: 'GET',
          url: '{{baseUrl}}/orders/1',
          headers: [['Authorization', 'Bearer {{almazToken}}']],
          tests: [
            'pm.test("Status is 200", () => pm.response.to.have.status(200));',
          ],
        }),
        reqItem('TC-18: GET /orders/2 (Almaz reads stranger order -> 404)', {
          method: 'GET',
          url: '{{baseUrl}}/orders/2',
          headers: [['Authorization', 'Bearer {{almazToken}}']],
          tests: [
            'pm.test("Status is 404 (not 403)", () => pm.response.to.have.status(404));',
            'pm.test("Message hides ownership", () => pm.expect(pm.response.json().message).to.eql("Order 2 not found"));',
          ],
        }),
        reqItem('TC-19: GET /orders/9999 (Non-existent order -> 404)', {
          method: 'GET',
          url: '{{baseUrl}}/orders/9999',
          headers: [['Authorization', 'Bearer {{almazToken}}']],
          tests: [
            'pm.test("Status is 404", () => pm.response.to.have.status(404));',
          ],
        }),
        reqItem('TC-20: POST /orders/1/cancel (Almaz cancels PENDING -> 204)', {
          method: 'POST',
          url: '{{baseUrl}}/orders/1/cancel',
          headers: [['Authorization', 'Bearer {{almazToken}}']],
          tests: [
            'pm.test("Status is 204", () => pm.response.to.have.status(204));',
          ],
        }),
        reqItem('TC-21: POST /orders/3/cancel (Almaz cancels ON_THE_WAY -> 403)', {
          method: 'POST',
          url: '{{baseUrl}}/orders/3/cancel',
          headers: [['Authorization', 'Bearer {{almazToken}}']],
          tests: [
            'pm.test("Status is 403", () => pm.response.to.have.status(403));',
          ],
        }),
        reqItem('TC-22: PATCH /orders/3/status (Courier ON_THE_WAY -> DELIVERED -> 200)', {
          method: 'PATCH',
          url: '{{baseUrl}}/orders/3/status',
          headers: [
            ['Authorization', 'Bearer {{courierToken}}'],
            ['Content-Type', 'application/json'],
          ],
          body: jsonBody({ status: 'DELIVERED' }),
          tests: [
            'pm.test("Status is 200", () => pm.response.to.have.status(200));',
            'pm.test("Order status becomes DELIVERED", () => pm.expect(pm.response.json().status).to.eql("DELIVERED"));',
          ],
        }),
        reqItem('TC-23: PATCH /orders/2/status (Courier tries CANCELLED -> 403)', {
          method: 'PATCH',
          url: '{{baseUrl}}/orders/2/status',
          headers: [
            ['Authorization', 'Bearer {{courierToken}}'],
            ['Content-Type', 'application/json'],
          ],
          body: jsonBody({ status: 'CANCELLED' }),
          tests: [
            'pm.test("Status is 403", () => pm.response.to.have.status(403));',
          ],
        }),
        reqItem('TC-24: PATCH /dishes/1 (Restaurant 1 edits own dish -> 200)', {
          method: 'PATCH',
          url: '{{baseUrl}}/dishes/1',
          headers: [
            ['Authorization', 'Bearer {{restaurantToken}}'],
            ['Content-Type', 'application/json'],
          ],
          body: jsonBody({ priceSantim: 35000 }),
          tests: [
            'pm.test("Status is 200", () => pm.response.to.have.status(200));',
          ],
        }),
        reqItem('TC-25: PATCH /dishes/3 (Restaurant 1 edits other menu -> 403)', {
          method: 'PATCH',
          url: '{{baseUrl}}/dishes/3',
          headers: [
            ['Authorization', 'Bearer {{restaurantToken}}'],
            ['Content-Type', 'application/json'],
          ],
          body: jsonBody({ priceSantim: 41000 }),
          tests: [
            'pm.test("Status is 403", () => pm.response.to.have.status(403));',
          ],
        }),
        reqItem('TC-26: DELETE /orders/4 (Almaz denied -> 403)', {
          method: 'DELETE',
          url: '{{baseUrl}}/orders/4',
          headers: [['Authorization', 'Bearer {{almazToken}}']],
          tests: [
            'pm.test("Status is 403", () => pm.response.to.have.status(403));',
          ],
        }),
        reqItem('TC-27: DELETE /orders/4 (Staff deletes -> 204)', {
          method: 'DELETE',
          url: '{{baseUrl}}/orders/4',
          headers: [['Authorization', 'Bearer {{staffToken}}']],
          tests: [
            'pm.test("Status is 204", () => pm.response.to.have.status(204));',
          ],
        }),
      ],
    },
    {
      name: 'Day 64 — File Uploads & Image Pipeline',
      item: [
        reqItem('TC-28: POST /restaurants/1/image (Valid JPEG -> 201 WebP)', {
          method: 'POST',
          url: '{{baseUrl}}/restaurants/1/image',
          headers: [['Authorization', 'Bearer {{restaurantToken}}']],
          body: fileBody('file', 'real.jpg', 'image/jpeg'),
          tests: [
            'pm.test("Status is 201", () => pm.response.to.have.status(201));',
            'const b = pm.response.json();',
            'pm.test("UUID WebP keys generated", () => { pm.expect(b.imageKey).to.match(/^restaurants\\/[0-9a-f-]+-jpg\\.webp$/); pm.expect(b.thumbKey).to.match(/^restaurants\\/[0-9a-f-]+-jpg-thumb\\.webp$/); });',
          ],
        }),
        reqItem('TC-29: POST /dishes/1/image (Valid PNG -> 201 WebP)', {
          method: 'POST',
          url: '{{baseUrl}}/dishes/1/image',
          headers: [['Authorization', 'Bearer {{restaurantToken}}']],
          body: fileBody('file', 'real.png', 'image/png'),
          tests: [
            'pm.test("Status is 201", () => pm.response.to.have.status(201));',
          ],
        }),
        reqItem('TC-30: POST /restaurants/1/image (Customer refused -> 403)', {
          method: 'POST',
          url: '{{baseUrl}}/restaurants/1/image',
          headers: [['Authorization', 'Bearer {{almazToken}}']],
          body: fileBody('file', 'real.jpg', 'image/jpeg'),
          tests: [
            'pm.test("Status is 403", () => pm.response.to.have.status(403));',
          ],
        }),
        reqItem('TC-31: POST /restaurants/2/image (Other restaurant -> 403)', {
          method: 'POST',
          url: '{{baseUrl}}/restaurants/2/image',
          headers: [['Authorization', 'Bearer {{restaurantToken}}']],
          body: fileBody('file', 'real.jpg', 'image/jpeg'),
          tests: [
            'pm.test("Status is 403", () => pm.response.to.have.status(403));',
          ],
        }),
        reqItem('TC-32: POST /restaurants/1/image (No file -> 400)', {
          method: 'POST',
          url: '{{baseUrl}}/restaurants/1/image',
          headers: [['Authorization', 'Bearer {{restaurantToken}}']],
          tests: [
            'pm.test("Status is 400", () => pm.response.to.have.status(400));',
          ],
        }),
        reqItem('TC-33: POST /restaurants/1/image (PHP renamed .jpg -> 422)', {
          method: 'POST',
          url: '{{baseUrl}}/restaurants/1/image',
          headers: [['Authorization', 'Bearer {{restaurantToken}}']],
          body: fileBody('file', 'shell.php.jpg', 'image/jpeg'),
          tests: [
            'pm.test("Magic-number rejects spoofed PHP with 422", () => pm.response.to.have.status(422));',
          ],
        }),
        reqItem('TC-34: POST /restaurants/1/image (Over 2 MB -> 413)', {
          method: 'POST',
          url: '{{baseUrl}}/restaurants/1/image',
          headers: [['Authorization', 'Bearer {{restaurantToken}}']],
          body: fileBody('file', 'huge-3mb.jpg', 'image/jpeg'),
          tests: [
            'pm.test("Status is 413", () => pm.response.to.have.status(413));',
          ],
        }),
        reqItem('TC-35: GET /restaurants/1 (Image URLs returned -> 200)', {
          method: 'GET',
          url: '{{baseUrl}}/restaurants/1',
          tests: [
            'pm.test("Status is 200", () => pm.response.to.have.status(200));',
            'const b = pm.response.json();',
            'pm.test("imageUrl and thumbUrl populated", () => { pm.expect(b.imageUrl).to.include("/static/restaurants/"); pm.expect(b.thumbUrl).to.include("-thumb.webp"); });',
          ],
        }),
      ],
    },
    {
      name: 'Day 65 — Orders & Email Notifications',
      item: [
        reqItem('TC-36: POST /orders (Creates order -> 201 + Location + async email)', {
          method: 'POST',
          url: '{{baseUrl}}/orders',
          headers: [
            ['Authorization', 'Bearer {{almazToken}}'],
            ['Content-Type', 'application/json'],
          ],
          body: jsonBody({
            customerName: 'Almaz',
            area: 'Bole',
            phone: '0912345678',
            lines: [
              { dishId: 1, quantity: 1 },
              { dishId: 2, quantity: 1 },
            ],
          }),
          tests: [
            'pm.test("Status is 201", () => pm.response.to.have.status(201));',
            'pm.test("Location header present", () => pm.response.to.have.header("Location"));',
            'pm.test("Server computed totalSantim = 60000", () => pm.expect(pm.response.json().totalSantim).to.eql(60000));',
          ],
        }),
        reqItem('TC-37: GET /orders (Almaz sees newly created order -> 200)', {
          method: 'GET',
          url: '{{baseUrl}}/orders',
          headers: [['Authorization', 'Bearer {{almazToken}}']],
          tests: [
            'pm.test("Status is 200", () => pm.response.to.have.status(200));',
            'pm.test("Almaz now has 3 orders", () => pm.expect(pm.response.json()).to.have.lengthOf(3));',
          ],
        }),
      ],
    },
    {
      name: 'Day 63 — API Security & Rate Limiting',
      item: [
        reqItem('TC-38: GET /health (Unthrottled + Helmet headers -> 200)', {
          method: 'GET',
          url: '{{baseUrl}}/health',
          tests: [
            'pm.test("Status is 200 { ok: true }", () => { pm.response.to.have.status(200); pm.expect(pm.response.json()).to.eql({ ok: true }); });',
            'pm.test("Helmet removed X-Powered-By and set security headers", () => { pm.expect(pm.response.headers.get("X-Powered-By")).to.be.undefined; pm.expect(pm.response.headers.get("Strict-Transport-Security")).to.be.a("string"); pm.expect(pm.response.headers.get("X-Content-Type-Options")).to.eql("nosniff"); });',
          ],
        }),
        reqItem('TC-39: OPTIONS /orders (Allowed Origin CORS -> 204)', {
          method: 'OPTIONS',
          url: '{{baseUrl}}/orders',
          headers: [
            ['Origin', 'https://addiseats.et'],
            ['Access-Control-Request-Method', 'POST'],
          ],
          tests: [
            'pm.test("Allowed origin echoed", () => pm.expect(pm.response.headers.get("Access-Control-Allow-Origin")).to.eql("https://addiseats.et"));',
          ],
        }),
        reqItem('TC-40: OPTIONS /orders (Disallowed Origin evil.example)', {
          method: 'OPTIONS',
          url: '{{baseUrl}}/orders',
          headers: [
            ['Origin', 'https://evil.example'],
            ['Access-Control-Request-Method', 'POST'],
          ],
          tests: [
            'pm.test("Evil origin omitted from Allow-Origin", () => pm.expect(pm.response.headers.get("Access-Control-Allow-Origin")).to.be.undefined);',
          ],
        }),
        reqItem('TC-41: POST /auth/register (Mass assignment roles -> 400)', {
          method: 'POST',
          url: '{{baseUrl}}/auth/register',
          headers: [['Content-Type', 'application/json']],
          body: jsonBody({
            email: 'attacker@example.et',
            password: 'StrongPassword123!',
            roles: ['staff'],
          }),
          tests: [
            'pm.test("Status is 400 naming roles", () => { pm.response.to.have.status(400); pm.expect(JSON.stringify(pm.response.json().message)).to.include("roles"); });',
          ],
        }),
        reqItem('TC-42: POST /auth/login (Wrong password -> 401 Invalid credentials)', {
          method: 'POST',
          url: '{{baseUrl}}/auth/login',
          headers: [['Content-Type', 'application/json']],
          body: jsonBody({
            email: 'dawit@example.et',
            password: 'wrong-password',
          }),
          tests: [
            'pm.test("Status is 401", () => pm.response.to.have.status(401));',
            'pm.test("Single enumeration-safe message", () => pm.expect(pm.response.json().message).to.eql("Invalid credentials"));',
          ],
        }),
        reqItem('TC-43: POST /auth/login (6th login attempt -> 429 + Retry-After)', {
          method: 'POST',
          url: '{{baseUrl}}/auth/login',
          headers: [
            ['Content-Type', 'application/json'],
            ['x-request-id', 'postman-ratelimit-001'],
          ],
          body: jsonBody({
            email: 'dawit@example.et',
            password: 'wrong-password',
          }),
          tests: [
            'pm.test("Status is 429 Too Many Requests", () => pm.response.to.have.status(429));',
            'pm.test("Retry-After header present", () => pm.expect(pm.response.headers.get("Retry-After")).to.be.a("string"));',
            'pm.test("Request ID echoed in error body", () => pm.expect(pm.response.json().requestId).to.eql("postman-ratelimit-001"));',
          ],
        }),
      ],
    },
  ],
};

fs.writeFileSync(
  path.join(postmanDir, 'Addis_Eats_Module4_Day60_65.postman_collection.json'),
  JSON.stringify(collection, null, 2),
);
console.log('Generated Addis_Eats_Module4_Day60_65.postman_collection.json');
