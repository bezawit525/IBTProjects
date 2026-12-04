import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';
import { ParseAreaPipe } from '../common/pipes/parse-area.pipe.js';
import { DishesModule } from '../dishes/dishes.module.js';
@Module({
  imports: [DishesModule],
  controllers: [OrdersController],
  providers: [OrdersService, ParseAreaPipe],
})
export class OrdersModule {}
