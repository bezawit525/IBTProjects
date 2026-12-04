import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsIn,
  IsString,
  Length,
  Max,
  Min,
  Matches,
  ValidateNested,
  IsOptional,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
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
  /** Customer full name. @example Beza */ @IsString()
  @Length(2, 80)
  customerName!: string;
  /** One of the supported delivery areas. @example Bole */ @IsIn([...AREAS])
  area!: string;
  /** TeleBirr phone number. @example 0912345678 */ @IsOptional()
  @IsString()
  @Matches(/^(?:\+251|0)9\d{8}$/)
  phone!: string;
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
