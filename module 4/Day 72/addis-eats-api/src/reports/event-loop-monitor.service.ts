import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { monitorEventLoopDelay } from 'node:perf_hooks';

export interface EventLoopLagStats {
  meanMs: number;
  p99Ms: number;
  maxMs: number;
}

@Injectable()
export class EventLoopMonitorService implements OnModuleInit, OnModuleDestroy {
  private readonly histogram: ReturnType<typeof monitorEventLoopDelay>;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(EventLoopMonitorService.name);
    this.histogram = monitorEventLoopDelay({ resolution: 20 });
  }

  onModuleInit(): void {
    this.histogram.enable();
    this.timer = setInterval(() => {
      const stats = this.getStats();
      this.logger.info(
        { loopMeanMs: stats.meanMs, loopP99Ms: stats.p99Ms },
        'event loop lag sample',
      );
      this.histogram.reset();
    }, 10_000);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.histogram.disable();
  }

  getStats(): EventLoopLagStats {
    const toMs = (ns: number) =>
      Number.isFinite(ns) && ns > 0 ? Number((ns / 1e6).toFixed(2)) : 0;
    return {
      meanMs: toMs(this.histogram.mean),
      p99Ms: toMs(this.histogram.percentile(99)),
      maxMs: toMs(this.histogram.max),
    };
  }
}
