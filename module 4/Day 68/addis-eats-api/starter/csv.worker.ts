import { parentPort, workerData } from 'node:worker_threads';

export function buildCsv(rows: Array<{ id: number; totalSantim: number }>): string {
  const lines = ['id,totalSantim'];
  for (const row of rows) {
    lines.push(`${row.id},${row.totalSantim}`);
  }
  return lines.join('\n');
}

if (parentPort && Array.isArray(workerData)) {
  parentPort.postMessage(buildCsv(workerData));
}
