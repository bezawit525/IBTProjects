import { Module } from '@nestjs/common';
import { OrderPolicyGuard } from '../common/guards/order-policy.guard.js';
import { OrderPolicy } from '../common/policies/order.policy.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  controllers: [OrdersController],
  providers: [OrdersService, OrderPolicy, OrderPolicyGuard],
  exports: [OrdersService, OrderPolicy],
})
export class OrdersModule {}
