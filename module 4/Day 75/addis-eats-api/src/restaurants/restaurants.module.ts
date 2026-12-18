import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { RestaurantPolicyGuard } from '../common/guards/restaurant-policy.guard.js';
import { RestaurantPolicy } from '../common/policies/restaurant.policy.js';
import { DishesModule } from '../dishes/dishes.module.js';
import { RestaurantsController } from './restaurants.controller.js';
import { RestaurantsGateway } from './restaurants.gateway.js';
import { RestaurantsService } from './restaurants.service.js';

@Module({
  imports: [AuthModule, DishesModule],
  controllers: [RestaurantsController],
  providers: [
    RestaurantsService,
    RestaurantPolicy,
    RestaurantPolicyGuard,
    RestaurantsGateway,
  ],
  exports: [RestaurantsService],
})
export class RestaurantsModule {}
