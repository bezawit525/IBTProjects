import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const SUPPORT_CATEGORIES = [
  'DELIVERY_FAILURE',
  'FOOD_QUALITY',
  'PAYMENT',
  'ACCOUNT',
  'OTHER',
] as const;

export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const URGENCY_LEVELS = ['LOW', 'HIGH'] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

export class TriageResultDto {
  @IsIn(SUPPORT_CATEGORIES)
  category!: SupportCategory;

  @IsIn(URGENCY_LEVELS)
  urgency!: UrgencyLevel;
}

export class CreateSupportMessageDto {
  @ApiProperty({ example: 'My order #102 arrived cold after 70 minutes.' })
  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  text!: string;

  @ApiPropertyOptional({ example: 102 })
  @IsOptional()
  @IsInt()
  @Min(1)
  orderId?: number;

  @ApiPropertyOptional({ example: 'Almaz Tesfaye' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  customerName?: string;

  @ApiPropertyOptional({ example: '+251911223344' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;
}

export const TRIAGE_FALLBACK: Readonly<{
  category: SupportCategory;
  urgency: UrgencyLevel;
}> = {
  category: 'OTHER',
  urgency: 'LOW',
};
