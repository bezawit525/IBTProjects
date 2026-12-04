import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator.js';
import { DishesService } from './dishes.service.js';

@ApiTags('dishes')
@Public()
@Controller({ path: 'dishes', version: '1' })
export class DishesController {
  constructor(private readonly service: DishesService) {}

  @Get()
  @ApiOperation({ summary: 'List dishes, optionally filtered by restaurant' })
  @ApiOkResponse({ description: 'Menu items with prices in santim' })
  findAll(@Query('restaurantId') restaurantId?: string) {
    const all = this.service.findAll();
    return restaurantId
      ? all.filter((d) => d.restaurantId === Number(restaurantId))
      : all;
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one dish by id' })
  @ApiOkResponse({ description: 'Dish details' })
  @ApiNotFoundResponse({ description: 'Dish does not exist' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }
}
