import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshDto {
  @ApiProperty({
    description: 'Valid refresh JWT issued on login or previous refresh',
  })
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}
