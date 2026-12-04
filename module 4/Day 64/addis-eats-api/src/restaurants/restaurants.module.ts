import { Module } from '@nestjs/common';
import { RestaurantPolicyGuard } from '../common/guards/restaurant-policy.guard.js';
import { RestaurantPolicy } from '../common/policies/restaurant.policy.js';
import { RestaurantsController } from './restaurants.controller.js';
import { RestaurantsService } from './restaurants.service.js';

@Module({
  controllers: [RestaurantsController],
  providers: [RestaurantsService, RestaurantPolicy, RestaurantPolicyGuard],
  exports: [RestaurantsService],
})
export class RestaurantsModule {}
