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
