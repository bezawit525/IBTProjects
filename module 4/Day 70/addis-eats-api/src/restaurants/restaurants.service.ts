import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import {
  ImagePipelineService,
  type StoredImageResult,
} from '../common/storage/image-pipeline.service.js';
import {
  STORAGE,
  type StorageService,
} from '../common/storage/storage.interface.js';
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
  ) {
    this.logger.setContext(RestaurantsService.name);
  }

  findAll(): RestaurantView[] {
    this.logger.info({ count: this.rows.length }, 'restaurants listed');
    return this.rows.map((r) => this.toView(r));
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

  findDishes(id: number) {
    const restaurant = this.findRawOne(id);
    return {
      restaurantId: id,
      restaurant: restaurant.name,
      dishes: [
        { id: 1, name: 'Kitfo', priceSantim: 35000 },
        { id: 2, name: 'Shiro', priceSantim: 25000 },
      ],
    };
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
