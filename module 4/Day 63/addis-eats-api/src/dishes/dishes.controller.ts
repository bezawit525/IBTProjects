import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CheckDishPolicy } from '../common/decorators/check-policy.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { DishPolicyGuard } from '../common/guards/dish-policy.guard.js';
import { DishesService } from './dishes.service.js';
import { UpdateDishDto } from './dto/update-dish.dto.js';

@ApiTags('dishes')
@Controller({ path: 'dishes', version: '1' })
export class DishesController {
  constructor(private readonly service: DishesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List dishes, optionally filtered by restaurant' })
  @ApiOkResponse({ description: 'Menu items with prices in santim' })
  findAll(@Query('restaurantId') restaurantId?: string) {
    const all = this.service.findAll();
    return restaurantId
      ? all.filter((d) => d.restaurantId === Number(restaurantId))
      : all;
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get one dish by id' })
  @ApiOkResponse({ description: 'Dish details' })
  @ApiNotFoundResponse({ description: 'Dish does not exist' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @Roles('restaurant', 'staff')
  @UseGuards(DishPolicyGuard)
  @CheckDishPolicy('edit')
  @ApiOperation({ summary: 'Update a dish on the restaurant own menu' })
  @ApiOkResponse({ description: 'Dish updated' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid Bearer token' })
  @ApiForbiddenResponse({
    description: 'Restaurant may only edit dishes on its own menu',
  })
  @ApiNotFoundResponse({ description: 'Dish does not exist' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateDishDto) {
    return this.service.update(id, dto);
  }
}
