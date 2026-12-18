export interface Dish {
  id: number;
  restaurantId: number;
  name: string;
  priceSantim: number;
  available: boolean;
  imageKey?: string;
  thumbKey?: string;
  imageOriginalName?: string;
  imageMimeType?: string;
  imageSize?: number;
}

export interface DishView {
  id: number;
  restaurantId: number;
  name: string;
  priceSantim: number;
  available: boolean;
  imageUrl: string | null;
  thumbUrl: string | null;
}

export const dishes: Dish[] = [
  { id: 1, restaurantId: 1, name: 'Kitfo', priceSantim: 35000, available: true },
  { id: 2, restaurantId: 1, name: 'Shiro', priceSantim: 25000, available: true },
  { id: 3, restaurantId: 2, name: 'Doro Wot', priceSantim: 40000, available: true },
  { id: 4, restaurantId: 2, name: 'Tibs', priceSantim: 45000, available: true },
  { id: 5, restaurantId: 4, name: 'Beyaynet', priceSantim: 30000, available: true },
];
