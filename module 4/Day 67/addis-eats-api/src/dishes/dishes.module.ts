import { Module } from '@nestjs/common';
import { DishPolicyGuard } from '../common/guards/dish-policy.guard.js';
import { DishPolicy } from '../common/policies/dish.policy.js';
import { DishesController } from './dishes.controller.js';
import { DishesService } from './dishes.service.js';

@Module({
  controllers: [DishesController],
  providers: [DishesService, DishPolicy, DishPolicyGuard],
  exports: [DishesService, DishPolicy],
})
export class DishesModule {}
