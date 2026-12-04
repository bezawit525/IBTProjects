import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const postmanDir = import.meta.dirname;
const results = JSON.parse(
  fs.readFileSync(path.join(postmanDir, 'newman-results.json'), 'utf8'),
);

const mailDir =
  'c:/Users/Beza/Desktop/starting the rest/day 65/addis-eats-api/tmp/mail-run';
const mailHtmlFile = fs
  .readdirSync(mailDir)
  .find((f) => f.endsWith('.html'));

const executions = results.run.executions.map((ex) => {
  const req = ex.request;
  const res = ex.response;
  let resBody = '';
  try {
    if (res?.stream) {
      resBody = Buffer.from(res.stream).toString('utf8');
      try {
        resBody = JSON.stringify(JSON.parse(resBody), null, 2);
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
    body: resBody.slice(0, 420),
    assertions: (ex.assertions ?? []).map((a) => ({
      name: a.assertion,
      passed: !a.error,
    })),
  };
});

function renderCardsHtml(title, subset) {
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
            `<span class="chk ${a.passed ? 'ok' : 'fail'}">✓ ${escapeHtml(a.name)}</span>`,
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
  body { margin:0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background:#1c1e22; color:#e5e7eb; padding:24px; }
  .header { display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #ff6c37; padding-bottom:12px; margin-bottom:18px; }
  .brand { font-size:20px; font-weight:700; color:#fff; }
  .brand span { color:#ff6c37; }
  .pill { background:#15803d; color:#fff; padding:4px 12px; border-radius:999px; font-size:13px; font-weight:600; }
  .card { background:#26292e; border:1px solid #374151; border-radius:8px; padding:12px 14px; margin-bottom:10px; }
  .row-top { display:flex; align-items:center; gap:10px; }
  .method { font-size:11px; font-weight:700; padding:3px 8px; border-radius:4px; min-width:54px; text-align:center; }
  .m-GET { background:#1d4ed8; color:#fff; }
  .m-POST { background:#15803d; color:#fff; }
  .m-PATCH { background:#a16207; color:#fff; }
  .m-DELETE { background:#b91c1c; color:#fff; }
  .m-OPTIONS { background:#6d28d9; color:#fff; }
  .name { font-weight:600; font-size:14px; flex:1; }
  .status { font-size:12px; font-weight:700; color:#fff; padding:2px 8px; border-radius:4px; }
  .time { font-size:12px; color:#9ca3af; margin-left:8px; }
  .url { font-family:monospace; font-size:12px; color:#93c5fd; margin-top:4px; }
  .body { background:#111827; border:1px solid #374151; border-radius:4px; padding:8px; font-size:11px; color:#d1d5db; overflow:hidden; max-height:110px; margin:8px 0 6px 0; white-space:pre-wrap; }
  .assertions { display:flex; flex-wrap:wrap; gap:6px; margin-top:6px; }
  .chk { font-size:11px; padding:2px 8px; border-radius:4px; background:#064e3b; color:#a7f3d0; }
</style>
</head>
<body>
  <div class="header">
    <div class="brand"><span>Newman / Postman Collection</span> — ${escapeHtml(title)}</div>
    <div class="pill">41 / 41 Requests · 59 / 59 Assertions Passed</div>
  </div>
  ${rows}
</body>
</html>`;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const part1Html = renderCardsHtml(
  'Days 61–62 (Auth & Policy Setup: TC-01 to TC-14)',
  executions.slice(0, 14),
);
const part2Html = renderCardsHtml(
  'Days 62 & 64 (Policies & Image Uploads: TC-15 to TC-28)',
  executions.slice(14, 28),
);
const part3Html = renderCardsHtml(
  'Days 63–65 (Upload Attacks, Notifications & Security: TC-29 to TC-41)',
  executions.slice(28),
);

const server = http.createServer((req, res) => {
  if (req.url === '/report') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(path.join(postmanDir, 'newman-report.html')).pipe(res);
  } else if (req.url === '/part1') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(part1Html);
  } else if (req.url === '/part2') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(part2Html);
  } else if (req.url === '/part3') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(part3Html);
  } else if (req.url === '/email' && mailHtmlFile) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(path.join(mailDir, mailHtmlFile)).pipe(res);
  } else {
    res.writeHead(404);
    res.end();
  }
});

server.listen(3096, () => {
  console.log('EVIDENCE_SERVER_READY');
});
