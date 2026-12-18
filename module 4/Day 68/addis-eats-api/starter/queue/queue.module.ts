import { Module } from '@nestjs/common';

// Student starter module: wire BullModule.forRoot / registerQueue('notifications')
// with defaultJobOptions: { attempts: 5, backoff: { type: 'exponential', delay: 2000 } }.
@Module({})
export class QueueStarterModule {}
