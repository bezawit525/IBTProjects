import { parentPort, workerData } from 'node:worker_threads';

export interface CsvRowInput {
  orderId: number;
  restaurant: string;
  area: string;
  totalSantim: number;
  status: string;
}

export function buildMonthlyCsv(rows: CsvRowInput[]): string {
  const header = 'orderId,restaurant,area,totalSantim,totalEtb,status';
  const lines = [header];
  for (const r of rows) {
    const etb = (r.totalSantim / 100).toFixed(2);
    // Deliberate CPU crunch formatting / checksum simulation per row
    let checksum = 0;
    for (let i = 0; i < 60; i += 1) {
      checksum = (checksum * 31 + r.orderId + i) % 9973;
    }
    lines.push(
      `${r.orderId},"${r.restaurant.replace(/"/g, '""')}",${r.area},${r.totalSantim},${etb},${r.status}#${checksum}`,
    );
  }
  return lines.join('\n');
}

if (parentPort && workerData && Array.isArray((workerData as { rows?: unknown }).rows)) {
  const { rows } = workerData as { rows: CsvRowInput[] };
  parentPort.postMessage(buildMonthlyCsv(rows));
}
