import { Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AI_SERVICE, type AiService } from '../common/ai/ai.interface.js';
import {
  ImagePipelineService,
  type StoredImageResult,
} from '../common/storage/image-pipeline.service.js';
import {
  STORAGE,
  type StorageService,
} from '../common/storage/storage.interface.js';
import { DISH_INTERNAL_EVENTS } from '../shared/events.js';
import { dishes as dishSeed, type Dish, type DishView } from './dish.types.js';
import type { UpdateDishDto } from './dto/update-dish.dto.js';

export interface DishDescriptionDraft {
  dishId: number;
  draft: string;
  cached: boolean;
  label: string;
  chunks: string[];
}

@Injectable()
export class DishesService {
  private readonly rows: Dish[] = dishSeed.map((d) => ({ ...d }));
  private readonly draftCache = new Map<number, string>();

  constructor(
    @Inject(STORAGE) private readonly storage: StorageService,
    private readonly imagePipeline: ImagePipelineService,
    @Inject(AI_SERVICE) private readonly ai: AiService,
    @Optional() private readonly events?: EventEmitter2,
  ) {}

  findAll(restaurantId?: number): DishView[] {
    const filtered =
      restaurantId !== undefined
        ? this.rows.filter((d) => d.restaurantId === restaurantId)
        : this.rows;
    return filtered.map((d) => this.toView(d));
  }

  findForRestaurant(restaurantId: number): DishView[] {
    return this.rows
      .filter((d) => d.restaurantId === restaurantId)
      .map((d) => this.toView(d));
  }

  findManyIn(ids: number[]): Dish[] {
    const byId = new Map(this.rows.map((d) => [d.id, d]));
    return ids.map((id) => byId.get(id)).filter((d): d is Dish => d !== undefined);
  }

  findRawOne(id: number): Dish {
    const dish = this.rows.find((x) => x.id === id);
    if (!dish) throw new NotFoundException(`Dish ${id} not found`);
    return dish;
  }

  findOne(id: number): DishView {
    return this.toView(this.findRawOne(id));
  }

  getReferencedKeys(): string[] {
    const keys: string[] = [];
    for (const d of this.rows) {
      if (d.imageKey) keys.push(d.imageKey);
      if (d.thumbKey) keys.push(d.thumbKey);
    }
    return keys;
  }

  update(id: number, dto: UpdateDishDto): DishView {
    const dish = this.findRawOne(id);
    if (dto.name !== undefined) {
      dish.name = dto.name;
    }
    if (dto.priceSantim !== undefined) {
      dish.priceSantim = dto.priceSantim;
    }
    if (dto.available !== undefined) {
      dish.available = dto.available;
    }
    this.events?.emit(DISH_INTERNAL_EVENTS.updated, {
      dishId: dish.id,
      restaurantId: dish.restaurantId,
      name: dish.name,
      priceSantim: dish.priceSantim,
      available: dish.available,
      at: new Date().toISOString(),
    });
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

  async draftDescription(id: number): Promise<DishDescriptionDraft> {
    const dish = this.findRawOne(id);
    const cachedDraft = this.draftCache.get(dish.id);
    if (cachedDraft) {
      return {
        dishId: dish.id,
        draft: cachedDraft,
        cached: true,
        label: 'Suggested description — please review',
        chunks: [cachedDraft],
      };
    }

    const chunks: string[] = [];
    if (this.ai.streamDescription) {
      for await (const chunk of this.ai.streamDescription(
        dish.name,
        dish.priceSantim,
      )) {
        chunks.push(chunk);
      }
    } else {
      const res = await this.ai.complete({
        system:
          'Write one concise 2-sentence Ethiopian menu description without health claims.',
        user: `Dish: ${dish.name}, Price: ETB ${(dish.priceSantim / 100).toFixed(2)}`,
        maxTokens: 100,
      });
      chunks.push(res.text);
    }

    const draft = chunks.join('').trim();
    this.draftCache.set(dish.id, draft);
    return {
      dishId: dish.id,
      draft,
      cached: false,
      label: 'Suggested description — please review',
      chunks,
    };
  }

  private toView(d: Dish): DishView {
    return {
      id: d.id,
      restaurantId: d.restaurantId,
      name: d.name,
      priceSantim: d.priceSantim,
      available: d.available,
      imageUrl: d.imageKey ? this.storage.urlFor(d.imageKey) : null,
      thumbUrl: d.thumbKey ? this.storage.urlFor(d.thumbKey) : null,
    };
  }
}
