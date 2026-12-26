import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function walkTs(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      walkTs(full, out);
    } else if (name.endsWith('.ts')) {
      out.push(full);
    }
  }
  return out;
}

const files = walkTs('src');
const checks = [
  ['1. process.env outside config.service.ts', /process\.env/, (f) => !f.endsWith('config.service.ts')],
  ['2. forwardRef', /forwardRef/, () => true],
  ['3. console.(log|warn|error)', /console\.(log|warn|error)/, () => true],
  ['4. localhost in src/', /localhost/, () => true],
  ['5. ApiKeyGuard in src/', /ApiKeyGuard/, () => true],
];

console.log('=== Addis Eats Capstone Audit Checks ===');
for (const [label, pattern, filter] of checks) {
  const hits = [];
  for (const file of files) {
    if (!filter(file)) continue;
    const lines = readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      if (pattern.test(line)) {
        hits.push(`${file}:${idx + 1}: ${line.trim()}`);
      }
    });
  }
  console.log(`${label}:`);
  console.log(hits.length === 0 ? '0 matches' : hits.join('\n'));
}
