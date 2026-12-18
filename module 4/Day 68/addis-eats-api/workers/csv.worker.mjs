import { parentPort, workerData } from 'node:worker_threads';

function buildMonthlyCsv(rows) {
  const header = 'orderId,restaurant,area,totalSantim,totalEtb,status';
  const lines = [header];
  for (const r of rows) {
    const etb = (r.totalSantim / 100).toFixed(2);
    let checksum = 0;
    for (let i = 0; i < 60; i += 1) {
      checksum = (checksum * 31 + r.orderId + i) % 9973;
    }
    lines.push(
      `${r.orderId},"${String(r.restaurant).replace(/"/g, '""')}",${r.area},${r.totalSantim},${etb},${r.status}#${checksum}`,
    );
  }
  return lines.join('\n');
}

if (parentPort && workerData && Array.isArray(workerData.rows)) {
  parentPort.postMessage(buildMonthlyCsv(workerData.rows));
}
