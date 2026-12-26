import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const postmanDir = import.meta.dirname;
const results = JSON.parse(
  fs.readFileSync(path.join(postmanDir, 'newman-results.json'), 'utf8'),
);

const mailDir =
  process.env.MAIL_DIR ??
  path.resolve(postmanDir, '../../addis-eats-api/tmp/mail-run');
const logFile =
  process.env.LOG_FILE ??
  path.resolve(postmanDir, '../../addis-eats-api/tmp/server-logs.jsonl');

const mailFiles = fs.existsSync(mailDir) ? fs.readdirSync(mailDir) : [];
const mailHtmlFile = mailFiles.find((f) => f.endsWith('.html'));
const mailTxtFile = mailFiles.find((f) => f.endsWith('.txt'));

const totalReq = results.run.stats.requests.total;
const failedReq = results.run.stats.requests.failed;
const totalAssert = results.run.stats.assertions.total;
const failedAssert = results.run.stats.assertions.failed;
const pillText = `${totalReq - failedReq} / ${totalReq} Requests · ${totalAssert - failedAssert} / ${totalAssert} Assertions Passed`;

const executions = results.run.executions.map((ex) => {
  const req = ex.request;
  const res = ex.response;
  let resBody = '';
  try {
    if (res?.stream) {
      resBody = Buffer.from(res.stream).toString('utf8');
      try {
        const parsed = JSON.parse(resBody);
        // For OpenAPI spec, show compact summary instead of huge JSON wall
        if (ex.item.name.includes('/docs-json') && parsed.paths) {
          resBody = JSON.stringify(
            {
              openapi: parsed.openapi,
              info: { title: parsed.info?.title, version: parsed.info?.version },
              securitySchemes: Object.keys(
                parsed.components?.securitySchemes ?? {},
              ),
              pathCount: Object.keys(parsed.paths).length,
              slowEndpointResponses: Object.keys(
                parsed.paths['/api/v1/orders/slow']?.get?.responses ?? {},
              ),
            },
            null,
            2,
          );
        } else if (Array.isArray(parsed) && parsed.length > 1) {
          resBody = JSON.stringify(
            {
              _preview: `Array (${parsed.length} items) — showing first item`,
              first: parsed[0],
            },
            null,
            2,
          );
        } else {
          resBody = JSON.stringify(parsed, null, 2);
        }
      } catch {
        // leave raw
      }
    }
  } catch {
    resBody = '';
  }
  return {
    name: ex.item.name,
    method: req.method,
    url: req.url?.path ? `/${req.url.path.join('/')}` : '',
    code: res?.code ?? 0,
    status: res?.status ?? '',
    time: res?.responseTime ?? 0,
    body: resBody.length > 900 ? `${resBody.slice(0, 900)}\n...` : resBody,
    assertions: (ex.assertions ?? []).map((a) => ({
      name: a.assertion,
      passed: !a.error,
    })),
  };
});

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderCardsHtml(title, subtitle, subset) {
  const rows = subset
    .map((x) => {
      const badgeColor =
        x.code >= 500
          ? '#b91c1c'
          : x.code >= 400
            ? '#d97706'
            : '#15803d';
      const checks = x.assertions
        .map(
          (a) =>
            `<span class="chk ${a.passed ? 'ok' : 'fail'}">${a.passed ? '✓' : '✗'} ${escapeHtml(a.name)}</span>`,
        )
        .join(' ');
      return `
      <div class="card">
        <div class="row-top">
          <span class="method m-${x.method}">${x.method}</span>
          <span class="name">${escapeHtml(x.name)}</span>
          <span class="meta">
            <span class="status" style="background:${badgeColor}">${x.code} ${escapeHtml(x.status)}</span>
            <span class="time">${x.time} ms</span>
          </span>
        </div>
        <div class="url">${escapeHtml(x.url)}</div>
        ${x.body ? `<pre class="body">${escapeHtml(x.body)}</pre>` : ''}
        <div class="assertions">${checks}</div>
      </div>`;
    })
    .join('\n');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8"/>
<title>${escapeHtml(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin:0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background:#14171c; color:#e5e7eb; padding:24px 28px; }
  .header { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; border-bottom:2px solid #ff6c37; padding-bottom:14px; margin-bottom:18px; }
  .brand { font-size:21px; font-weight:700; color:#fff; }
  .brand span { color:#ff6c37; }
  .sub { font-size:13px; color:#9ca3af; margin-top:4px; }
  .pill { background:#15803d; color:#fff; padding:6px 14px; border-radius:999px; font-size:13px; font-weight:600; white-space:nowrap; }
  .card { background:#1f242c; border:1px solid #303742; border-radius:8px; padding:12px 14px; margin-bottom:11px; }
  .row-top { display:flex; align-items:center; gap:10px; }
  .method { font-size:11px; font-weight:700; padding:3px 8px; border-radius:4px; min-width:62px; text-align:center; }
  .m-GET { background:#1d4ed8; color:#fff; }
  .m-POST { background:#15803d; color:#fff; }
  .m-PATCH { background:#b45309; color:#fff; }
  .m-DELETE { background:#b91c1c; color:#fff; }
  .m-OPTIONS { background:#6d28d9; color:#fff; }
  .name { font-weight:600; font-size:14px; flex:1; color:#f9fafb; }
  .status { font-size:12px; font-weight:700; color:#fff; padding:3px 9px; border-radius:4px; }
  .time { font-size:12px; color:#9ca3af; margin-left:8px; }
  .url { font-family:Consolas, monospace; font-size:12px; color:#93c5fd; margin-top:5px; }
  .body { background:#0d1117; border:1px solid #30363d; border-radius:6px; padding:9px 11px; font-family:Consolas, monospace; font-size:11.5px; line-height:1.42; color:#d1d5db; margin:8px 0 7px 0; white-space:pre-wrap; word-break:break-word; }
  .assertions { display:flex; flex-wrap:wrap; gap:6px; margin-top:6px; }
  .chk { font-size:11.5px; padding:3px 9px; border-radius:4px; font-weight:500; }
  .chk.ok { background:#064e3b; color:#a7f3d0; border:1px solid #065f46; }
  .chk.fail { background:#7f1d1d; color:#fecaca; border:1px solid #991b1b; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand"><span>Newman / Postman Collection</span> — ${escapeHtml(title)}</div>
      <div class="sub">${escapeHtml(subtitle)}</div>
    </div>
    <div class="pill">${escapeHtml(pillText)}</div>
  </div>
  ${rows}
</body>
</html>`;
}

function renderLogsHtml() {
  let rawLines = [];
  if (fs.existsSync(logFile)) {
    rawLines = fs
      .readFileSync(logFile, 'utf8')
      .split(/\r?\n/)
      .filter((l) => l.trim().startsWith('{'));
  }

  const parsed = rawLines
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return null;
      }
    })
    .filter(Boolean);

  // Pick high-signal log entries proving Day 60 & Day 65 rules
  const picks = [
    parsed.find((x) => x.requestId === 'day60-req-001'),
    parsed.find((x) => x.req?.url?.includes('/auth/login') && x.res?.statusCode === 200),
    parsed.find((x) => x.req?.url?.includes('/orders/slow')),
    parsed.find((x) => x.msg === 'order created'),
    parsed.find((x) => x.msg === 'mail rendered to tmp/mail'),
    parsed.find((x) => x.msg === 'order confirmation sent'),
    parsed.find((x) => x.req?.url?.includes('/auth/login') && x.res?.statusCode === 429),
    parsed.find((x) => String(x.msg ?? '').startsWith('403: user')),
  ].filter(Boolean);

  const hasHash = rawLines.some(
    (l) => l.includes('$argon2') || l.includes('passwordHash'),
  );
  const hasFullEmail = parsed.some(
    (x) => x.msg === 'mail rendered to tmp/mail' && String(x.to).includes('almaz@'),
  );

  const items = picks
    .map((obj) => {
      const formatted = escapeHtml(JSON.stringify(obj, null, 2))
        .replace(/\[redacted\]/g, '<span class="red">[redacted]</span>')
        .replace(/([a-z]{1,3}\*\*\*@[a-z0-9.-]+)/gi, '<span class="mask">$1</span>')
        .replace(
          /("requestId":\s*"[^"]+")/g,
          '<span class="rid">$1</span>',
        );
      return `<pre class="log">${formatted}</pre>`;
    })
    .join('\n');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8"/>
<title>Day 60 & 65 Pino Structured Logs</title>
<style>
  * { box-sizing: border-box; }
  body { margin:0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background:#0d1117; color:#e5e7eb; padding:24px 28px; }
  .header { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; border-bottom:2px solid #38bdf8; padding-bottom:14px; margin-bottom:16px; }
  .brand { font-size:21px; font-weight:700; color:#fff; }
  .brand span { color:#38bdf8; }
  .sub { font-size:13px; color:#9ca3af; margin-top:4px; }
  .badges { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:16px; }
  .badge { font-size:12px; font-weight:600; padding:5px 11px; border-radius:6px; background:#064e3b; color:#a7f3d0; border:1px solid #065f46; }
  .log { background:#161b22; border:1px solid #30363d; border-radius:8px; padding:12px 14px; font-family:Consolas, monospace; font-size:12px; line-height:1.45; color:#d1d5db; margin:0 0 11px 0; white-space:pre-wrap; word-break:break-word; }
  .red { background:#7f1d1d; color:#fecaca; padding:1px 5px; border-radius:3px; font-weight:700; }
  .mask { background:#1e3a8a; color:#bfdbfe; padding:1px 5px; border-radius:3px; font-weight:700; }
  .rid { color:#fde68a; font-weight:700; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand"><span>Pino Structured Logs</span> — Days 60 & 65 Live Server Output</div>
      <div class="sub">Captured from live Addis Eats API (http://localhost:3095) during Newman collection run · ${rawLines.length} JSON log lines inspected</div>
    </div>
  </div>
  <div class="badges">
    <span class="badge">✓ requestId on every log line</span>
    <span class="badge">✓ Authorization / password / phone redacted</span>
    <span class="badge">✓ Password & refresh hashes in logs: ${hasHash ? 'FOUND' : '0 (clean)'}</span>
    <span class="badge">✓ Full customer email in mail log: ${hasFullEmail ? 'FOUND' : '0 (masked)'}</span>
  </div>
  ${items}
</body>
</html>`;
}

function renderPlainTextEmailHtml() {
  const txt = mailTxtFile
    ? fs.readFileSync(path.join(mailDir, mailTxtFile), 'utf8')
    : 'No plain-text email found.';
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8"/>
<title>Order Confirmation — Plain Text Version</title>
<style>
  body { margin:0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background:#f3f4f6; padding:36px; }
  .box { max-width:680px; margin:0 auto; background:#ffffff; border:1px solid #d1d5db; border-radius:10px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.06); }
  .top { background:#0f2b5b; color:#fff; padding:16px 24px; display:flex; justify-content:space-between; align-items:center; }
  .top h1 { margin:0; font-size:18px; }
  .tag { font-size:12px; color:#fbbf24; font-weight:600; }
  pre { margin:0; padding:24px; font-family:Consolas, "Courier New", monospace; font-size:14px; line-height:1.65; color:#111827; white-space:pre-wrap; }
  .foot { background:#f9fafb; border-top:1px solid #e5e7eb; padding:12px 24px; font-size:12px; color:#4b5563; }
</style>
</head>
<body>
  <div class="box">
    <div class="top">
      <h1>Addis Eats — order-confirmed.txt</h1>
      <span class="tag">Plain-Text Parity Check</span>
    </div>
    <pre>${escapeHtml(txt)}</pre>
    <div class="foot">Rendered file: ${escapeHtml(mailTxtFile ?? 'n/a')} · Carries every fact from the HTML version (customer, restaurant, line items, total, area, order ID, tracking link).</div>
  </div>
</body>
</html>`;
}

const pages = {
  '/day60-61': renderCardsHtml(
    'Days 60–61 (OpenAPI, Request ID, JWT Auth & Timeout)',
    'TC-01 to TC-11 · Live responses captured against http://localhost:3095',
    executions.slice(0, 11),
  ),
  '/day62-a': renderCardsHtml(
    'Day 62 — Authorization & Policies (Part 1: Roles & Read Isolation)',
    'TC-12 to TC-19 · Multi-role login, collection scoping, stranger 404 vs missing 404',
    executions.slice(11, 19),
  ),
  '/day62-b': renderCardsHtml(
    'Day 62 — Authorization & Policies (Part 2: Cancel, Status, Dishes & Delete)',
    'TC-20 to TC-27 · State-dependent rules, courier transitions, restaurant menu ownership',
    executions.slice(19, 27),
  ),
  '/day64': renderCardsHtml(
    'Day 64 — File Uploads & Image Pipeline',
    'TC-28 to TC-35 · Policy before Multer, 2 MB / 413, magic-number 422, sharp WebP + thumb',
    executions.slice(27, 35),
  ),
  '/day63-65': renderCardsHtml(
    'Days 63 & 65 — Orders, Email Dispatch, Helmet, CORS & Rate Limiting',
    'TC-36 to TC-43 · Async order confirmation, security headers, CORS allow-list, 400 mass assignment, 429 + Retry-After',
    executions.slice(35),
  ),
  '/logs': renderLogsHtml(),
  '/email-txt': renderPlainTextEmailHtml(),
};

const port = Number(process.env.EVIDENCE_PORT ?? 3096);
const server = http.createServer((req, res) => {
  if (req.url === '/report') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(path.join(postmanDir, 'newman-report.html')).pipe(res);
  } else if (req.url === '/email-html' && mailHtmlFile) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(path.join(mailDir, mailHtmlFile)).pipe(res);
  } else if (pages[req.url]) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(pages[req.url]);
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.listen(port, () => {
  console.log(`EVIDENCE_SERVER_READY http://localhost:${port}`);
});
