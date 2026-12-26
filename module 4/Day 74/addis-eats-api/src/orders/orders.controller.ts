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
  UseGuards,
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
  ApiPropertyOptional,
  ApiRequestTimeoutResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import type { Response } from 'express';
import {
  CheckPolicy,
  CurrentOrder,
} from '../common/decorators/check-policy.decorator.js';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { OrderPolicyGuard } from '../common/guards/order-policy.guard.js';
import { PageQueryDto } from '../common/pagination.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { UpdateStatusDto } from './dto/update-status.dto.js';
import { OrderResponseDto, PaginatedOrdersDto } from './order-response.dto.js';
import { AREAS, type Area, type Order, type OrderStatus } from './order.types.js';
import { OrdersService } from './orders.service.js';

class ListOrdersQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: AREAS, example: 'Bole' })
  @IsOptional()
  @IsIn([...AREAS])
  area?: Area;
}

@ApiTags('orders')
@ApiBearerAuth()
@Controller({ path: 'orders', version: '1' })
export class OrdersController {
  constructor(private readonly service: OrdersService) {}

  @Get()
  @Roles('customer', 'courier', 'restaurant', 'staff')
  @ApiOperation({
    summary: 'List orders visible to the caller, paginated and newest first',
  })
  @ApiOkResponse({
    type: PaginatedOrdersDto,
    description: 'Paginated orders scoped to the caller role/ownership',
  })
  @ApiBadRequestResponse({ description: 'Invalid filter or pagination query' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid Bearer token' })
  @ApiForbiddenResponse({ description: 'Insufficient role' })
  findAll(
    @CurrentUser() user: AuthUser,
    @Query() query: ListOrdersQueryDto,
  ) {
    return this.service.all(user, query);
  }

  @Get('slow')
  @ApiOperation({ summary: 'Demonstrate request timeout handling' })
  @ApiOkResponse({ description: 'Slow response when timeout is disabled' })
  @ApiRequestTimeoutResponse({ description: 'Request exceeded five seconds' })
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
  @Roles('customer', 'courier', 'restaurant', 'staff')
  @UseGuards(OrderPolicyGuard)
  @CheckPolicy('read')
  @ApiOperation({ summary: 'Get one order by id (enforces OrderPolicy read)' })
  @ApiOkResponse({ type: OrderResponseDto })
  @ApiNotFoundResponse({
    description: 'Order does not exist or not visible to caller',
  })
  findOne(@CurrentOrder() order: Order) {
    return order;
  }

  @Post()
  @Roles('customer', 'staff')
  @ApiOperation({ summary: 'Place an order from menu dish ids and quantities' })
  @ApiCreatedResponse({
    type: OrderResponseDto,
    description: 'Order created; total computed from menu prices',
  })
  @ApiBadRequestResponse({
    description: 'DTO validation failed or dish id is invalid',
  })
  @ApiForbiddenResponse({ description: 'Insufficient role' })
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateOrderDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const order = this.service.create(dto, user);
    res.setHeader('Location', `/api/v1/orders/${order.id}`);
    return order;
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('customer', 'staff')
  @UseGuards(OrderPolicyGuard)
  @CheckPolicy('cancel')
  @ApiOperation({
    summary: 'Cancel own PENDING order (enforces OrderPolicy cancel)',
  })
  @ApiNoContentResponse({ description: 'Order cancelled' })
  @ApiForbiddenResponse({
    description: 'Order cannot be cancelled in current state',
  })
  @ApiNotFoundResponse({
    description: 'Order does not exist or not visible to caller',
  })
  cancel(@CurrentOrder() order: Order, @CurrentUser() user: AuthUser): void {
    this.service.cancel(order.id, user);
  }

  @Patch(':id/status')
  @Roles('courier', 'restaurant', 'staff')
  @UseGuards(OrderPolicyGuard)
  @CheckPolicy('updateStatus')
  @ApiOperation({
    summary: 'Advance an order through its allowed status transitions',
  })
  @ApiOkResponse({ type: OrderResponseDto })
  @ApiNotFoundResponse({
    description: 'Order does not exist or not visible to caller',
  })
  @ApiForbiddenResponse({
    description: 'Action not allowed for caller role/state',
  })
  @ApiConflictResponse({ description: 'Status transition is not allowed' })
  updateStatus(
    @CurrentOrder() order: Order,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateStatusDto,
  ) {
    return this.service.updateStatus(order.id, dto.status as OrderStatus, user);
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
