import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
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
import { Throttle } from '@nestjs/throttler';
import { CheckRestaurantPolicy } from '../common/decorators/check-policy.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { RestaurantPolicyGuard } from '../common/guards/restaurant-policy.guard.js';
import { PageQueryDto } from '../common/pagination.js';
import { RequiredImageFilePipe } from '../common/pipes/required-image-file.pipe.js';
import {
  PaginatedDishesDto,
  PaginatedRestaurantsDto,
  RestaurantViewDto,
  StoredImageDto,
} from '../common/swagger-views.dto.js';
import { RestaurantsService } from './restaurants.service.js';

@ApiTags('restaurants')
@Controller({ path: 'restaurants', version: '1' })
export class RestaurantsController {
  constructor(private readonly service: RestaurantsService) {}

  @Public()
  @Get()
  @Throttle({ default: { ttl: 60_000, limit: 600 } })
  @ApiOperation({ summary: 'List restaurants (paginated)' })
  @ApiOkResponse({
    type: PaginatedRestaurantsDto,
    description: 'Paginated restaurants, including kitchens that are currently closed',
  })
  @ApiBadRequestResponse({ description: 'Invalid pagination query parameters' })
  findAll(@Query() q: PageQueryDto) {
    return this.service.findAll(q);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get one restaurant by id' })
  @ApiOkResponse({ type: RestaurantViewDto, description: 'Restaurant details' })
  @ApiBadRequestResponse({ description: 'Non-integer restaurant id' })
  @ApiNotFoundResponse({ description: 'Restaurant does not exist' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Public()
  @Get(':id/dishes')
  @ApiOperation({ summary: 'List dishes for a restaurant (paginated)' })
  @ApiOkResponse({ type: PaginatedDishesDto, description: 'Paginated restaurant menu' })
  @ApiBadRequestResponse({ description: 'Invalid id or pagination parameters' })
  @ApiNotFoundResponse({ description: 'Restaurant does not exist' })
  findDishes(
    @Param('id', ParseIntPipe) id: number,
    @Query() q: PageQueryDto,
  ) {
    return this.service.findDishes(id, q);
  }

  @Post(':id/image')
  @ApiBearerAuth()
  @Roles('restaurant', 'staff')
  @UseGuards(RestaurantPolicyGuard)
  @CheckRestaurantPolicy('manage')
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
    summary: 'Upload and re-encode a restaurant cover image (max 2 MB)',
  })
  @ApiCreatedResponse({
    type: StoredImageDto,
    description: 'WebP full & thumbnail keys generated and stored',
  })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid Bearer token' })
  @ApiForbiddenResponse({
    description: 'Insufficient role or not own restaurant',
  })
  @ApiNotFoundResponse({ description: 'Restaurant does not exist' })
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
}
