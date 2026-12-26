import { Module } from '@nestjs/common';
import { EventLoopMonitorService } from './event-loop-monitor.service.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';

@Module({
  controllers: [ReportsController],
  providers: [EventLoopMonitorService, ReportsService],
  exports: [EventLoopMonitorService, ReportsService],
})
export class ReportsModule {}
