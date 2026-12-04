import { ApiProperty } from '@nestjs/swagger';

export class TokenPairDto {
  @ApiProperty({ description: 'Short-lived Bearer access token (15m)' })
  accessToken!: string;

  @ApiProperty({
    description: 'Long-lived refresh token (7d), rotated on each refresh',
  })
  refreshToken!: string;
}
