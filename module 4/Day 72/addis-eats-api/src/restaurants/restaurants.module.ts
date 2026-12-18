import { Module } from '@nestjs/common';
import { RestaurantPolicyGuard } from '../common/guards/restaurant-policy.guard.js';
import { RestaurantPolicy } from '../common/policies/restaurant.policy.js';
import { DishesModule } from '../dishes/dishes.module.js';
import { RestaurantsController } from './restaurants.controller.js';
import { RestaurantsService } from './restaurants.service.js';

@Module({
  imports: [DishesModule],
  controllers: [RestaurantsController],
  providers: [RestaurantsService, RestaurantPolicy, RestaurantPolicyGuard],
  exports: [RestaurantsService],
})
export class RestaurantsModule {}
