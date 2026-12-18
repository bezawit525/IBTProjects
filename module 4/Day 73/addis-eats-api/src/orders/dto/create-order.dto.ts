import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { AREAS } from '../order.types.js';

export class OrderLineDto {
  @ApiProperty({ example: 1, description: 'Menu dish id' })
  @IsInt()
  @Min(1)
  dishId!: number;

  @ApiProperty({ example: 2, minimum: 1, maximum: 20 })
  @IsInt()
  @Min(1)
  @Max(20)
  quantity!: number;
}

export class CreateOrderDto {
  @ApiProperty({
    example: 'Almaz',
    minLength: 2,
    maxLength: 80,
    required: false,
  })
  @IsOptional()
  @IsString()
  @Length(2, 80)
  customerName?: string;

  @ApiProperty({ enum: AREAS, example: 'Bole' })
  @IsIn([...AREAS])
  area!: string;

  @ApiProperty({ example: '0912345678', required: false })
  @IsOptional()
  @IsString()
  @Matches(/^(?:\+251|0)9\d{8}$/)
  phone?: string;

  @ApiProperty({
    type: [OrderLineDto],
    minItems: 1,
    example: [{ dishId: 1, quantity: 1 }],
  })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => OrderLineDto)
  lines!: OrderLineDto[];
}
