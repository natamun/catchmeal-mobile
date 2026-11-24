import type { FoodItem } from '../../data/types/food';
import { matchesSearch } from '../ui/search';

/** A food whose name or brand holds every word of the search. */
export function matchesFood(food: FoodItem, query: string) {
  return matchesSearch([food.name, food.brand], query);
}
