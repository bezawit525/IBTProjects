import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OrderPolicyGuard } from '../common/guards/order-policy.guard.js';
import { OrderPolicy } from '../common/policies/order.policy.js';
import { DishesModule } from '../dishes/dishes.module.js';
import { OrdersController } from './orders.controller.js';
import { OrdersGateway } from './orders.gateway.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [AuthModule, DishesModule],
  controllers: [OrdersController],
  providers: [OrdersService, OrderPolicy, OrderPolicyGuard, OrdersGateway],
  exports: [OrdersService, OrderPolicy],
})
export class OrdersModule {}
