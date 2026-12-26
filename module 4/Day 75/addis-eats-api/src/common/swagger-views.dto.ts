import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RestaurantViewDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Habesha 2000' })
  name!: string;

  @ApiProperty({ example: 'Bole', enum: ['Bole', 'Piassa', 'Megenagna', 'Kazanchis'] })
  area!: string;

  @ApiProperty({ example: true })
  isOpen!: boolean;

  @ApiPropertyOptional({ example: '/static/restaurants/example.webp', nullable: true })
  imageUrl!: string | null;

  @ApiPropertyOptional({ example: '/static/restaurants/example-thumb.webp', nullable: true })
  thumbUrl!: string | null;
}

export class DishViewDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 1 })
  restaurantId!: number;

  @ApiProperty({ example: 'Kitfo' })
  name!: string;

  @ApiProperty({ example: 35000, description: 'Whole santim; 35000 = 350 ETB' })
  priceSantim!: number;

  @ApiProperty({ example: true })
  available!: boolean;

  @ApiPropertyOptional({ example: null, nullable: true })
  imageUrl!: string | null;

  @ApiPropertyOptional({ example: null, nullable: true })
  thumbUrl!: string | null;
}

export class StoredImageDto {
  @ApiProperty({ example: 'dishes/uuid-jpg.webp' })
  imageKey!: string;

  @ApiProperty({ example: 'dishes/uuid-jpg-thumb.webp' })
  thumbKey!: string;

  @ApiProperty({ example: '/static/dishes/uuid-jpg.webp' })
  imageUrl!: string;

  @ApiProperty({ example: '/static/dishes/uuid-jpg-thumb.webp' })
  thumbUrl!: string;
}

export class PaginatedRestaurantsDto {
  @ApiProperty({ type: [RestaurantViewDto] })
  items!: RestaurantViewDto[];

  @ApiProperty({ example: 4 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  pageSize!: number;
}

export class PaginatedDishesDto {
  @ApiProperty({ type: [DishViewDto] })
  items!: DishViewDto[];

  @ApiProperty({ example: 2 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  pageSize!: number;
}

export class HealthResponseDto {
  @ApiProperty({ example: true })
  ok!: boolean;
}

export class EventLoopLagStatsDto {
  @ApiProperty({ example: 20.4 })
  meanMs!: number;

  @ApiProperty({ example: 22.8 })
  p99Ms!: number;

  @ApiProperty({ example: 45.1 })
  maxMs!: number;
}

export class ReportMetricsDto {
  @ApiProperty({ example: 'worker_threads' })
  mode!: string;

  @ApiProperty({ example: 50000 })
  rows!: number;

  @ApiProperty({ example: 2450000 })
  bytes!: number;

  @ApiProperty({ example: 142 })
  elapsedMs!: number;

  @ApiProperty({ type: EventLoopLagStatsDto })
  loopLag!: EventLoopLagStatsDto;
}

export class SupportMessageResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 1 })
  customerId!: number;

  @ApiPropertyOptional({ example: 102, nullable: true })
  orderId!: number | null;

  @ApiProperty({ example: 'My order #102 arrived cold after 70 minutes.' })
  text!: string;

  @ApiPropertyOptional({ example: 'FOOD_QUALITY', nullable: true })
  category!: string | null;

  @ApiPropertyOptional({ example: 'LOW', nullable: true })
  urgency!: string | null;

  @ApiProperty({ example: 'PENDING', enum: ['PENDING', 'COMPLETED'] })
  triageStatus!: string;

  @ApiProperty({ example: '2026-12-18T10:00:00.000Z' })
  createdAt!: string;

  @ApiPropertyOptional({ example: null, nullable: true })
  classifiedAt!: string | null;
}

export class QueuedJobResponseDto {
  @ApiProperty({ example: 'sweep:manual:1734516000000' })
  id!: string;
}
