import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  ImagePipelineService,
  type StoredImageResult,
} from '../common/storage/image-pipeline.service.js';
import {
  STORAGE,
  type StorageService,
} from '../common/storage/storage.interface.js';
import { dishes as dishSeed, type Dish, type DishView } from './dish.types.js';
import type { UpdateDishDto } from './dto/update-dish.dto.js';

@Injectable()
export class DishesService {
  private readonly rows: Dish[] = dishSeed.map((d) => ({ ...d }));

  constructor(
    @Inject(STORAGE) private readonly storage: StorageService,
    private readonly imagePipeline: ImagePipelineService,
  ) {}

  findAll(): DishView[] {
    return this.rows.map((d) => this.toView(d));
  }

  findRawOne(id: number): Dish {
    const dish = this.rows.find((x) => x.id === id);
    if (!dish) throw new NotFoundException(`Dish ${id} not found`);
    return dish;
  }

  findOne(id: number): DishView {
    return this.toView(this.findRawOne(id));
  }

  update(id: number, dto: UpdateDishDto): DishView {
    const dish = this.findRawOne(id);
    if (dto.name !== undefined) {
      dish.name = dto.name;
    }
    if (dto.priceSantim !== undefined) {
      dish.priceSantim = dto.priceSantim;
    }
    return this.toView(dish);
  }

  async setImage(
    id: number,
    file: Express.Multer.File,
  ): Promise<StoredImageResult> {
    const dish = this.findRawOne(id);
    return this.imagePipeline.processAndStore('dishes', file, async (meta) => {
      const previousImageKey = dish.imageKey;
      const previousThumbKey = dish.thumbKey;
      dish.imageKey = meta.imageKey;
      dish.thumbKey = meta.thumbKey;
      dish.imageOriginalName = meta.imageOriginalName;
      dish.imageMimeType = meta.imageMimeType;
      dish.imageSize = meta.imageSize;
      return { previousImageKey, previousThumbKey };
    });
  }

  private toView(d: Dish): DishView {
    return {
      id: d.id,
      restaurantId: d.restaurantId,
      name: d.name,
      priceSantim: d.priceSantim,
      imageUrl: d.imageKey ? this.storage.urlFor(d.imageKey) : null,
      thumbUrl: d.thumbKey ? this.storage.urlFor(d.thumbKey) : null,
    };
  }
}
