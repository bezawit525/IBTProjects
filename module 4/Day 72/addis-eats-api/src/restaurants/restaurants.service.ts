import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { paginate, type Page, type PageQueryDto } from '../common/pagination.js';
import {
  ImagePipelineService,
  type StoredImageResult,
} from '../common/storage/image-pipeline.service.js';
import {
  STORAGE,
  type StorageService,
} from '../common/storage/storage.interface.js';
import type { DishView } from '../dishes/dish.types.js';
import { DishesService } from '../dishes/dishes.service.js';
import {
  restaurants as restaurantSeed,
  type Restaurant,
  type RestaurantView,
} from './restaurant.types.js';

@Injectable()
export class RestaurantsService {
  private readonly rows: Restaurant[] = restaurantSeed.map((r) => ({ ...r }));

  constructor(
    private readonly logger: PinoLogger,
    @Inject(STORAGE) private readonly storage: StorageService,
    private readonly imagePipeline: ImagePipelineService,
    private readonly dishes: DishesService,
  ) {
    this.logger.setContext(RestaurantsService.name);
  }

  findAll(q: PageQueryDto = { page: 1, pageSize: 20 }): Page<RestaurantView> {
    this.logger.info({ count: this.rows.length }, 'restaurants listed');
    return paginate(
      this.rows.map((r) => this.toView(r)),
      q,
    );
  }

  findRawOne(id: number): Restaurant {
    const item = this.rows.find((x) => x.id === id);
    if (!item) throw new NotFoundException(`Restaurant ${id} not found`);
    return item;
  }

  findOne(id: number): RestaurantView {
    return this.toView(this.findRawOne(id));
  }

  getReferencedKeys(): string[] {
    const keys: string[] = [];
    for (const r of this.rows) {
      if (r.imageKey) keys.push(r.imageKey);
      if (r.thumbKey) keys.push(r.thumbKey);
    }
    return keys;
  }

  findDishes(
    id: number,
    q: PageQueryDto = { page: 1, pageSize: 20 },
  ): Page<DishView> {
    this.findRawOne(id);
    return paginate(this.dishes.findForRestaurant(id), q);
  }

  async setImage(
    id: number,
    file: Express.Multer.File,
  ): Promise<StoredImageResult> {
    const restaurant = this.findRawOne(id);
    return this.imagePipeline.processAndStore(
      'restaurants',
      file,
      async (meta) => {
        const previousImageKey = restaurant.imageKey;
        const previousThumbKey = restaurant.thumbKey;
        restaurant.imageKey = meta.imageKey;
        restaurant.thumbKey = meta.thumbKey;
        restaurant.imageOriginalName = meta.imageOriginalName;
        restaurant.imageMimeType = meta.imageMimeType;
        restaurant.imageSize = meta.imageSize;
        this.logger.info(
          { restaurantId: id, size: file.size, mime: meta.imageMimeType },
          'restaurant image stored',
        );
        return { previousImageKey, previousThumbKey };
      },
    );
  }

  private toView(r: Restaurant): RestaurantView {
    return {
      id: r.id,
      name: r.name,
      area: r.area,
      isOpen: r.isOpen,
      imageUrl: r.imageKey ? this.storage.urlFor(r.imageKey) : null,
      thumbUrl: r.thumbKey ? this.storage.urlFor(r.thumbKey) : null,
    };
  }
}
