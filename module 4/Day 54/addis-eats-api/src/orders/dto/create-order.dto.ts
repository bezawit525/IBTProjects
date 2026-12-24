import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';
import { AREAS, type Area } from '../order.types';

export class CreateOrderDto {
  @IsString()
  customer!: string;

  @IsIn([...AREAS])
  area!: Area;

  @IsInt()
  @Min(1)
  totalSantim!: number;

  @IsOptional()
  @Matches(/^(?:\+251|0)9\d{8}$/, {
    message: 'phone must be a valid TeleBirr number',
  })
  phone?: string;
}
