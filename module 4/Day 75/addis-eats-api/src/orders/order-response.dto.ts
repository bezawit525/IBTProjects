import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OrderLineResponseDto {
  @ApiProperty({ example: 1 })
  dishId!: number;

  @ApiProperty({ example: 'Kitfo' })
  name!: string;

  @ApiProperty({ example: 2 })
  quantity!: number;

  @ApiProperty({
    example: 35000,
    description: 'Unit price locked at order creation in integer santim',
  })
  unitPriceSantim!: number;
}

export class OrderResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 1 })
  customerId!: number;

  @ApiProperty({ example: 1 })
  restaurantId!: number;

  @ApiPropertyOptional({ example: 3 })
  courierId?: number;

  @ApiProperty({ example: 'Almaz' })
  customerName!: string;

  @ApiProperty({ example: 'Bole' })
  area!: string;

  @ApiProperty({ example: 'PENDING' })
  status!: string;

  @ApiProperty({ type: [OrderLineResponseDto] })
  lines!: OrderLineResponseDto[];

  @ApiProperty({ example: 35000, description: 'Whole santim; 35000 = 350 ETB' })
  totalSantim!: number;
}

export class PaginatedOrdersDto {
  @ApiProperty({ type: [OrderResponseDto] })
  items!: OrderResponseDto[];

  @ApiProperty({ example: 4 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  pageSize!: number;
}
