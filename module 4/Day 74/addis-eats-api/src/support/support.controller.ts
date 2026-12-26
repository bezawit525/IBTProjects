import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { SupportMessageResponseDto } from '../common/swagger-views.dto.js';
import { CreateSupportMessageDto } from './support.dto.js';
import { SupportService } from './support.service.js';

@ApiTags('support-messages')
@ApiBearerAuth()
@Controller({ path: 'support-messages', version: '1' })
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles('customer', 'restaurant', 'courier', 'staff')
  @ApiOperation({
    summary:
      'Submit a support message; returns 201 immediately while triage runs off the request path',
  })
  @ApiCreatedResponse({
    type: SupportMessageResponseDto,
    description: 'Support message accepted for triage',
  })
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateSupportMessageDto,
  ) {
    return this.support.create(user, dto);
  }

  @Get(':id')
  @Roles('customer', 'restaurant', 'courier', 'staff')
  @ApiOperation({ summary: 'Read a support message and its triage status' })
  @ApiOkResponse({
    type: SupportMessageResponseDto,
    description: 'Support message details',
  })
  @ApiNotFoundResponse({ description: 'Support message not found' })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.support.findOneForUser(id, user);
  }
}
