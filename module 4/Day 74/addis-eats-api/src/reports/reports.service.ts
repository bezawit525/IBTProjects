import { Injectable } from '@nestjs/common';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { buildMonthlyCsv, type CsvRowInput } from './csv.worker.js';
import {
  EventLoopMonitorService,
  type EventLoopLagStats,
} from './event-loop-monitor.service.js';

@Injectable()
export class ReportsService {
  constructor(private readonly loopMonitor: EventLoopMonitorService) {}

  private sampleRows(count: number): CsvRowInput[] {
    const clamped = Math.max(100, Math.min(count, 200_000));
    const areas = ['Bole', 'Piassa', 'Kazanchis', 'Sarbet'] as const;
    const statuses = ['PENDING', 'PREPARING', 'ON_THE_WAY', 'DELIVERED'] as const;
    const rows: CsvRowInput[] = [];
    for (let i = 0; i < clamped; i += 1) {
      rows.push({
        orderId: i + 1,
        restaurant: i % 2 === 0 ? 'Yod Abyssinia' : 'Tomoca & Kitchen',
        area: areas[i % areas.length],
        totalSantim: 35000 + (i % 5) * 5000,
        status: statuses[i % statuses.length],
      });
    }
    return rows;
  }

  runBlockingCpuReport(durationMs = 200, rowCount = 40_000): {
    mode: 'blocking';
    rows: number;
    bytes: number;
    elapsedMs: number;
    loopLag: EventLoopLagStats;
  } {
    const started = Date.now();
    // Deliberately hold the single JS event loop for at least durationMs to demonstrate lag spike.
    let sink = 0;
    while (Date.now() - started < durationMs) {
      for (let i = 0; i < 50_000; i += 1) {
        sink = (sink + i * 17) % 100_003;
      }
    }
    const csv = buildMonthlyCsv(this.sampleRows(rowCount));
    const elapsedMs = Date.now() - started;
    return {
      mode: 'blocking',
      rows: rowCount + (sink < 0 ? 1 : 0),
      bytes: Buffer.byteLength(csv, 'utf8'),
      elapsedMs,
      loopLag: this.loopMonitor.getStats(),
    };
  }

  async runWorkerCsvReport(rowCount = 50_000): Promise<{
    mode: 'worker_threads';
    rows: number;
    bytes: number;
    elapsedMs: number;
    loopLag: EventLoopLagStats;
    preview: string;
  }> {
    const started = Date.now();
    const rows = this.sampleRows(rowCount);
    const workerPath = join(process.cwd(), 'workers', 'csv.worker.mjs');

    const csv = await new Promise<string>((resolvePromise, rejectPromise) => {
      const worker = new Worker(workerPath, { workerData: { rows } });
      worker.once('message', (msg: string) => {
        resolvePromise(msg);
      });
      worker.once('error', rejectPromise);
      worker.once('exit', (code) => {
        if (code !== 0) {
          rejectPromise(new Error(`CSV worker exited with code ${code}`));
        }
      });
    });

    return {
      mode: 'worker_threads',
      rows: rows.length,
      bytes: Buffer.byteLength(csv, 'utf8'),
      elapsedMs: Date.now() - started,
      loopLag: this.loopMonitor.getStats(),
      preview: csv.split('\n').slice(0, 3).join('\n'),
    };
  }
}
