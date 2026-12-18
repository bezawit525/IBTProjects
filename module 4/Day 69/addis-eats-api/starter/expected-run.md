# Expected Newman Run Output

Command:
```bash
npm run test:api
```

Expected summary:
- Iterations: 1
- Requests: 39+ across folders `00 Setup` .. `05 Async`
- Negative/refusal requests: >= 50% of total requests
- Failed assertions: **0**
- Exit code: **0**
- Generated HTML report: `reports/api-report.html` (git-ignored)
