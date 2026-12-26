import {
  Controller,
  Inject,
  Injectable,
  Post,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { PinoLogger } from 'nestjs-pino';
import { Roles } from '../common/decorators/roles.decorator.js';
import { QueuedJobResponseDto } from '../common/swagger-views.dto.js';
import {
  NOTIFICATIONS_QUEUE,
  type NotificationsQueuePort,
} from './queue.interface.js';

@Injectable()
export class MaintenanceService {
  constructor(
    @Inject(NOTIFICATIONS_QUEUE) private readonly queue: NotificationsQueuePort,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(MaintenanceService.name);
  }

  @Cron('0 3 * * 0', {
    name: 'sweep-orphans',
    timeZone: 'Africa/Addis_Ababa',
  })
  async enqueueWeeklyOrphanSweep(dateStamp?: string): Promise<{ id: string }> {
    const dayKey =
      dateStamp ?? new Date().toISOString().slice(0, 10);
    const job = await this.queue.add(
      'sweep-orphans',
      {},
      { jobId: `sweep:${dayKey}` },
    );
    this.logger.info({ jobId: job.id }, 'enqueued weekly orphan sweep');
    return job;
  }
}

@ApiTags('maintenance')
@ApiBearerAuth()
@Controller({ path: 'maintenance', version: '1' })
export class MaintenanceController {
  constructor(private readonly maintenance: MaintenanceService) {}

  @Post('sweep-orphans')
  @Roles('staff')
  @ApiOperation({ summary: 'Enqueue orphan file sweep job (staff only)' })
  @ApiCreatedResponse({
    type: QueuedJobResponseDto,
    description: 'Orphan sweep job queued',
  })
  triggerSweep() {
    return this.maintenance.enqueueWeeklyOrphanSweep(`manual:${Date.now()}`);
  }
}
