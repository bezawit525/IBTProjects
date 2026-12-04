import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ParseAreaPipe } from '../common/pipes/parse-area.pipe.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { UpdateStatusDto } from './dto/update-status.dto.js';
import { OrderResponseDto } from './order-response.dto.js';
import type { Area, OrderStatus } from './order.types.js';
import { OrdersService } from './orders.service.js';

@ApiTags('orders')
@ApiBearerAuth()
@Controller({ path: 'orders', version: '1' })
export class OrdersController {
  constructor(private readonly service: OrdersService) {}

  @Get()
  @ApiOperation({
    summary: 'List orders, newest first, optionally filtered by delivery area',
  })
  @ApiOkResponse({ description: 'Orders sorted newest first' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid Bearer token' })
  findAll(@Query('area', ParseAreaPipe) area?: Area) {
    return this.service.all(area);
  }

  @Get('slow')
  @ApiOperation({ summary: 'Demonstrate request timeout handling' })
  @ApiOkResponse({ description: 'Slow response when timeout is disabled' })
  @ApiConflictResponse({ description: 'Request exceeded five seconds' })
  slow() {
    return this.service.slow();
  }

  @Get('staff-only')
  @Roles('staff')
  @ApiOperation({ summary: 'Check staff-only access' })
  @ApiOkResponse({ description: 'Staff access granted' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid Bearer token' })
  @ApiForbiddenResponse({ description: 'Insufficient role' })
  staffOnly() {
    return { message: 'Staff access granted' };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one order by id' })
  @ApiOkResponse({ type: OrderResponseDto })
  @ApiNotFoundResponse({ description: 'Order does not exist' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Place an order from menu dish ids and quantities' })
  @ApiCreatedResponse({
    type: OrderResponseDto,
    description: 'Order created; total computed from menu prices',
  })
  @ApiBadRequestResponse({
    description: 'DTO validation failed or dish id is invalid',
  })
  create(
    @Body() dto: CreateOrderDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const order = this.service.create(dto);
    res.setHeader('Location', `/api/v1/orders/${order.id}`);
    return order;
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: 'Advance an order through its allowed status transitions',
  })
  @ApiOkResponse({ type: OrderResponseDto })
  @ApiNotFoundResponse({ description: 'Order does not exist' })
  @ApiConflictResponse({ description: 'Status transition is not allowed' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStatusDto,
  ) {
    return this.service.updateStatus(id, dto.status as OrderStatus);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('staff')
  @ApiOperation({ summary: 'Delete an order (staff only)' })
  @ApiNoContentResponse({ description: 'Order deleted' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid Bearer token' })
  @ApiForbiddenResponse({ description: 'Insufficient role' })
  @ApiNotFoundResponse({ description: 'Order does not exist' })
  remove(@Param('id', ParseIntPipe) id: number): void {
    this.service.remove(id);
  }
}
