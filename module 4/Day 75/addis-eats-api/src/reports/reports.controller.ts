import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator.js';
import {
  EventLoopLagStatsDto,
  ReportMetricsDto,
} from '../common/swagger-views.dto.js';
import { EventLoopMonitorService } from './event-loop-monitor.service.js';
import { ReportsService } from './reports.service.js';

@ApiTags('reports')
@ApiBearerAuth()
@Controller({ path: 'reports', version: '1' })
export class ReportsController {
  constructor(
    private readonly reports: ReportsService,
    private readonly loopMonitor: EventLoopMonitorService,
  ) {}

  @Get('blocking')
  @Roles('staff')
  @ApiOperation({
    summary:
      'Deliberately CPU-blocking route to contrast event-loop lag against worker_threads',
  })
  @ApiOkResponse({
    type: ReportMetricsDto,
    description: 'Blocking report metrics returned',
  })
  blocking(
    @Query('ms') ms?: string,
    @Query('rows') rows?: string,
  ) {
    const duration = Math.min(Math.max(Number(ms ?? 180), 50), 1000);
    const rowCount = Math.min(Math.max(Number(rows ?? 10_000), 100), 100_000);
    return this.reports.runBlockingCpuReport(duration, rowCount);
  }

  @Get('csv-worker')
  @Roles('staff')
  @ApiOperation({
    summary: 'Generate heavy monthly CSV in a worker_threads Worker without blocking the loop',
  })
  @ApiOkResponse({
    type: ReportMetricsDto,
    description: 'CSV generated in background thread',
  })
  csvWorker(@Query('rows') rows?: string) {
    const rowCount = Math.min(Math.max(Number(rows ?? 50_000), 100), 200_000);
    return this.reports.runWorkerCsvReport(rowCount);
  }

  @Get('loop-lag')
  @Roles('staff')
  @ApiOperation({ summary: 'Inspect current event-loop delay histogram stats' })
  @ApiOkResponse({
    type: EventLoopLagStatsDto,
    description: 'Current event-loop delay histogram stats',
  })
  loopLag() {
    return this.loopMonitor.getStats();
  }
}
