export type RecipeCategory =
  | 'BREAKFAST'
  | 'STARTER'
  | 'MAIN'
  | 'SIDE'
  | 'DESSERT'
  | 'SNACK'
  | 'SAUCE'
  | 'DRINK';

/** The categories in the order of a menu. */
export const RECIPE_CATEGORIES: readonly RecipeCategory[] = [
  'BREAKFAST',
  'STARTER',
  'MAIN',
  'SIDE',
  'DESSERT',
  'SNACK',
  'SAUCE',
  'DRINK',
];

export const RECIPE_CATEGORY_LABELS: Record<RecipeCategory, string> = {
  BREAKFAST: 'Petit-déjeuner',
  STARTER: 'Entrée',
  MAIN: 'Plat',
  SIDE: 'Accompagnement',
  DESSERT: 'Dessert',
  SNACK: 'Collation',
  SAUCE: 'Sauce',
  DRINK: 'Boisson',
};

/** Calories and macros, in kcal and grams. */
export interface Nutrition {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

/**
 * A line of a recipe to save: a food of the library with its quantity in the
 * food's base unit, or a text written freely ("sel, poivre") that counts for
 * no calories. `section` is the part of the recipe it belongs to.
 */
export type IngredientInput =
  | { foodItemId: number; quantity: number; section?: string | null }
  | { label: string; section?: string | null };

/** A line of a saved recipe, a food or a text, with its section or null. */
export type RecipeIngredient = { id: number; section: string | null } & (
  { foodItemId: number; quantity: number } | { label: string }
);

/** Whether a line is a text rather than a food. */
export const isTextIngredient = <T extends object>(
  item: T,
): item is Extract<T, { label: string }> => 'label' in item;

/**
 * A recipe of the user's library, made for `servings` servings. Its totals
 * come from the current values of its foods; a serving logged in the journal
 * keeps the values of that day. An archived recipe is hidden from the lists
 * but kept for the meals that logged it.
 */
export interface Recipe {
  id: number;
  name: string;
  servings: number;
  category: RecipeCategory | null;
  prepMinutes: number | null;
  /** How it cooks, written freely: "25 min au four à 180 °C". */
  cooking: string | null;
  /** Free notes: replacements, storage, anything else. */
  notes: string | null;
  ingredients: RecipeIngredient[];
  /** The preparation, one text per step, in order. */
  steps: string[];
  /** Calories and macros of the whole recipe. */
  totals: Nutrition;
  archived: boolean;
}

export interface RecipeInput {
  name: string;
  servings: number;
  category: RecipeCategory | null;
  prepMinutes: number | null;
  cooking: string | null;
  notes: string | null;
  /**
   * In order. A section is a name its ingredients share; those of one
   * section follow each other.
   */
  ingredients: IngredientInput[];
  steps: string[];
}

/** The servings and ingredients of a recipe cooked once, adapted or not. */
export interface CookInput {
  servings: number;
  ingredients: RecipeInput['ingredients'];
}

/**
 * A recipe cooked once: a copy of its servings and ingredients, adapted or
 * not, whose servings the journal logs over several days. What is not logged
 * yet is a leftover, until it is eaten or discarded.
 */
export interface Batch {
  id: number;
  recipeId: number;
  /** The recipe's name. */
  name: string;
  /** The day it was cooked (YYYY-MM-DD). */
  cookedOn: string;
  servings: number;
  /** The servings not logged yet. */
  remaining: number;
  /** Its ingredients or servings differ from the recipe's. */
  adapted: boolean;
  discarded: boolean;
  /**
   * Calories and macros of the whole batch, from the values its foods had
   * the day it was cooked.
   */
  totals: Nutrition;
}
