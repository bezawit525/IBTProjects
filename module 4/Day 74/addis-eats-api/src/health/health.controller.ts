import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../common/decorators/public.decorator.js';
import { HealthResponseDto } from '../common/swagger-views.dto.js';

@ApiTags('health')
@Public()
@SkipThrottle()
@Controller({ path: 'health', version: '1' })
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Health check for load balancers (unthrottled)' })
  @ApiOkResponse({ type: HealthResponseDto, description: 'Service is healthy' })
  health() {
    return { ok: true };
  }
}
