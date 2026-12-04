import { Injectable, NotFoundException } from '@nestjs/common';
import { dishes as dishSeed, type Dish } from './dish.types.js';
import type { UpdateDishDto } from './dto/update-dish.dto.js';

@Injectable()
export class DishesService {
  private readonly rows: Dish[] = dishSeed.map((d) => ({ ...d }));

  findAll(): Dish[] {
    return this.rows;
  }

  findOne(id: number): Dish {
    const dish = this.rows.find((x) => x.id === id);
    if (!dish) throw new NotFoundException(`Dish ${id} not found`);
    return dish;
  }

  update(id: number, dto: UpdateDishDto): Dish {
    const dish = this.findOne(id);
    if (dto.name !== undefined) {
      dish.name = dto.name;
    }
    if (dto.priceSantim !== undefined) {
      dish.priceSantim = dto.priceSantim;
    }
    return dish;
  }
}
