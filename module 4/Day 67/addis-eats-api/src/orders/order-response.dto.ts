import { ApiProperty } from '@nestjs/swagger';

export class OrderResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 1 })
  customerId!: number;

  @ApiProperty({ example: 1 })
  restaurantId!: number;

  @ApiProperty({ example: 'Almaz' })
  customerName!: string;

  @ApiProperty({ example: 'Bole' })
  area!: string;

  @ApiProperty({ example: 'PENDING' })
  status!: string;

  @ApiProperty({ example: 35000, description: 'Whole santim; 35000 = 350 ETB' })
  totalSantim!: number;
}
