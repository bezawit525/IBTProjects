import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';
import { CheckDishPolicy } from '../common/decorators/check-policy.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { DishPolicyGuard } from '../common/guards/dish-policy.guard.js';
import { paginate, PageQueryDto } from '../common/pagination.js';
import { RequiredImageFilePipe } from '../common/pipes/required-image-file.pipe.js';
import {
  DishViewDto,
  PaginatedDishesDto,
  StoredImageDto,
} from '../common/swagger-views.dto.js';
import { DishesService } from './dishes.service.js';
import { UpdateDishDto } from './dto/update-dish.dto.js';

class ListDishesQueryDto extends PageQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  restaurantId?: number;
}

@ApiTags('dishes')
@Controller({ path: 'dishes', version: '1' })
export class DishesController {
  constructor(private readonly service: DishesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List dishes, paginated and optionally filtered by restaurant' })
  @ApiOkResponse({ type: PaginatedDishesDto, description: 'Paginated menu items with prices in santim' })
  @ApiBadRequestResponse({ description: 'Invalid restaurantId or pagination parameters' })
  findAll(@Query() q: ListDishesQueryDto) {
    return paginate(this.service.findAll(q.restaurantId), q);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get one dish by id' })
  @ApiOkResponse({ type: DishViewDto, description: 'Dish details' })
  @ApiBadRequestResponse({ description: 'Non-integer dish id' })
  @ApiNotFoundResponse({ description: 'Dish does not exist' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @Roles('restaurant', 'staff')
  @UseGuards(DishPolicyGuard)
  @CheckDishPolicy('edit')
  @ApiOperation({ summary: 'Update a dish on the restaurant own menu' })
  @ApiOkResponse({ type: DishViewDto, description: 'Dish updated' })
  @ApiBadRequestResponse({ description: 'Invalid payload or forbidden field (e.g. restaurantId)' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid Bearer token' })
  @ApiForbiddenResponse({
    description: 'Restaurant may only edit dishes on its own menu',
  })
  @ApiNotFoundResponse({ description: 'Dish does not exist' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateDishDto) {
    return this.service.update(id, dto);
  }

  @Post(':id/image')
  @ApiBearerAuth()
  @Roles('restaurant', 'staff')
  @UseGuards(DishPolicyGuard)
  @CheckDishPolicy('manage')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 2 * 1024 * 1024 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({
    summary: 'Upload and re-encode a dish photograph (max 2 MB)',
  })
  @ApiCreatedResponse({
    type: StoredImageDto,
    description: 'WebP full & thumbnail keys generated and stored',
  })
  @ApiForbiddenResponse({
    description: 'Restaurant may only upload images for dishes on its own menu',
  })
  @ApiPayloadTooLargeResponse({ description: 'Image exceeds 2 MB limit' })
  @ApiUnprocessableEntityResponse({
    description: 'Invalid or corrupt image bytes',
  })
  uploadImage(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile(RequiredImageFilePipe) file: Express.Multer.File,
  ) {
    return this.service.setImage(id, file);
  }

  @Post(':id/description/draft')
  @ApiBearerAuth()
  @Roles('restaurant', 'staff')
  @UseGuards(DishPolicyGuard)
  @CheckDishPolicy('edit')
  @ApiOperation({
    summary:
      'Generate a cached human-reviewed menu description draft (never auto-saved)',
  })
  @ApiCreatedResponse({ description: 'Draft description generated or cached' })
  draftDescription(@Param('id', ParseIntPipe) id: number) {
    return this.service.draftDescription(id);
  }
}
