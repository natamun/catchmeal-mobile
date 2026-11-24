import type { Nutrition } from './types/recipe';

/** No calories and no macros: where a sum starts. */
const NO_NUTRITION: Nutrition = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

/**
 * Values given for `per` of something (100 g of a food, the servings of a
 * recipe), scaled to `quantity` of it. The saved lines and the totals shown
 * before saving both use it, so they always agree.
 */
export function nutritionFor(
  values: Nutrition,
  quantity: number,
  per: number,
): Nutrition {
  const scale = quantity / per;
  return {
    kcal: values.kcal * scale,
    protein: values.protein * scale,
    carbs: values.carbs * scale,
    fat: values.fat * scale,
  };
}

/** Two sets of calories and macros added up. */
function addNutrition(a: Nutrition, b: Nutrition): Nutrition {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    carbs: a.carbs + b.carbs,
    fat: a.fat + b.fat,
  };
}

/** The calories and macros of a list, added up in its order. */
export function sumNutrition(list: readonly Nutrition[]): Nutrition {
  return list.reduce(addNutrition, NO_NUTRITION);
}
