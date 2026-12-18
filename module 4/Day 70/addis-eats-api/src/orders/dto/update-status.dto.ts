import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export const STATUSES = [
  'PENDING',
  'PREPARING',
  'ON_THE_WAY',
  'DELIVERED',
  'CANCELLED',
] as const;
export type Status = (typeof STATUSES)[number];

export class UpdateStatusDto {
  @ApiProperty({ enum: STATUSES, example: 'DELIVERED' })
  @IsIn(STATUSES)
  status!: Status;
}
