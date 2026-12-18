import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

export class UpdateDishDto {
  @ApiPropertyOptional({
    example: 'Special Kitfo',
    minLength: 2,
    maxLength: 80,
  })
  @IsOptional()
  @IsString()
  @Length(2, 80)
  name?: string;

  @ApiPropertyOptional({ example: 38000, minimum: 100, maximum: 10_000_000 })
  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(10_000_000)
  priceSantim?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  available?: boolean;
}
