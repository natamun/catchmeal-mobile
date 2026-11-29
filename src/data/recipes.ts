import type { Database, Executor, SqlValue } from '../db/database';
import { byName } from '../utils/sort';
import { DataError } from './errors';
import { groupBy } from './groupBy';
import { nutritionFor, sumNutrition } from './nutrition';
import {
  RECIPE_CATEGORIES,
  type Nutrition,
  type Recipe,
  type RecipeCategory,
  type RecipeInput,
} from './types/recipe';
import {
  checkChoice,
  checkNumber,
  checkOptionalNumber,
  checkOptionalText,
  checkText,
} from './validation';

const GONE = "Cette recette n'existe plus.";

/** The limits the database keeps for a recipe; the recipe form checks them too. */
export const RECIPE_LIMITS = {
  name: 120,
  servings: 50,
  prepMinutes: 1440,
  cooking: 500,
  notes: 2000,
  step: 500,
  steps: 30,
  ingredients: 50,
  section: 60,
  /** Of one ingredient, in the food's unit. */
  quantity: 10000,
} as const;

interface RecipeRow {
  id: number;
  name: string;
  servings: number;
  category: RecipeCategory | null;
  prep_minutes: number | null;
  cooking: string | null;
  notes: string | null;
  archived: number;
}

/** A quantity of a food with the food's values, to compute totals. */
export interface ScaledFood {
  quantity: number;
  base_quantity: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** An ingredient with the values of its food, to compute the totals. */
interface IngredientRow {
  id: number;
  recipe_id: number;
  food_item_id: number;
  quantity: number;
  section: string | null;
  base_quantity: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

interface StepRow {
  recipe_id: number;
  instruction: string;
}

/** An ingredient checked and cleaned. */
export type Ingredient = Required<RecipeInput['ingredients'][number]>;

/** The fields of a recipe checked and cleaned, its ingredients apart. */
function validateRecipe(input: RecipeInput) {
  if (!Array.isArray(input.steps)) {
    throw new DataError('Valeur invalide : préparation.');
  }
  if (input.steps.length > RECIPE_LIMITS.steps) {
    throw new DataError(`${RECIPE_LIMITS.steps} étapes maximum par recette.`);
  }
  return {
    name: checkText(input.name, 'nom', RECIPE_LIMITS.name),
    servings: checkNumber(input.servings, 'nombre de portions', {
      min: 0,
      exclusive: true,
      max: RECIPE_LIMITS.servings,
      integer: true,
    }),
    category:
      input.category === null || input.category === undefined
        ? null
        : checkChoice(input.category, 'catégorie', RECIPE_CATEGORIES),
    prepMinutes: checkOptionalNumber(
      input.prepMinutes,
      'temps de préparation',
      {
        min: 0,
        exclusive: true,
        max: RECIPE_LIMITS.prepMinutes,
        integer: true,
      },
    ),
    cooking: checkOptionalText(input.cooking, 'cuisson', RECIPE_LIMITS.cooking),
    notes: checkOptionalText(input.notes, 'notes', RECIPE_LIMITS.notes),
    steps: input.steps.map((step) =>
      checkText(step, 'étape', RECIPE_LIMITS.step),
    ),
  };
}

/**
 * Checks the ingredients: foods of the library, not archived, unless this
 * recipe already holds them (editing it, or cooking it, must keep working).
 */
export async function checkIngredients(
  tx: Executor,
  ingredients: unknown,
  recipeId: number | null,
): Promise<Ingredient[]> {
  if (!Array.isArray(ingredients) || ingredients.length === 0) {
    throw new DataError('La recette doit contenir au moins un ingrédient.');
  }
  if (ingredients.length > RECIPE_LIMITS.ingredients) {
    throw new DataError(
      `${RECIPE_LIMITS.ingredients} ingrédients maximum par recette.`,
    );
  }
  const lines = (ingredients as Ingredient[]).map((item) => ({
    foodItemId: checkNumber(item.foodItemId, 'aliment', {
      min: 0,
      exclusive: true,
      integer: true,
    }),
    quantity: checkNumber(item.quantity, 'quantité', {
      min: 0,
      exclusive: true,
      max: RECIPE_LIMITS.quantity,
    }),
    section: checkOptionalText(item.section, 'section', RECIPE_LIMITS.section),
  }));

  const ids = [...new Set(lines.map(({ foodItemId }) => foodItemId))];
  const foods = await tx.query<{ id: number }>(
    `SELECT id FROM food_item
     WHERE id IN (${ids.map(() => '?').join(', ')})
       AND (archived = 0 OR EXISTS (SELECT 1 FROM recipe_ingredient WHERE food_item_id = food_item.id AND recipe_id = ?))`,
    [...ids, recipeId],
  );
  if (foods.length !== ids.length) {
    throw new DataError("Un des aliments n'existe plus.");
  }
  return lines;
}

async function insertParts(
  tx: Executor,
  recipeId: number,
  ingredients: Ingredient[],
  steps: string[],
) {
  for (const [position, item] of ingredients.entries()) {
    await tx.run(
      `INSERT INTO recipe_ingredient (recipe_id, food_item_id, position, quantity, section)
       VALUES (?, ?, ?, ?, ?)`,
      [recipeId, item.foodItemId, position, item.quantity, item.section],
    );
  }
  for (const [position, instruction] of steps.entries()) {
    await tx.run(
      'INSERT INTO recipe_step (recipe_id, position, instruction) VALUES (?, ?, ?)',
      [recipeId, position, instruction],
    );
  }
}

/** The values of each food scaled to its quantity, added up. */
export function totalsOf(ingredients: ScaledFood[]): Nutrition {
  return sumNutrition(
    ingredients.map((item) =>
      nutritionFor(item, item.quantity, item.base_quantity),
    ),
  );
}

/**
 * The calories and macros of ingredients, from the values their foods have
 * now.
 */
export async function ingredientTotals(
  tx: Executor,
  ingredients: Ingredient[],
): Promise<Nutrition> {
  const ids = [...new Set(ingredients.map(({ foodItemId }) => foodItemId))];
  const values = await tx.query<Omit<ScaledFood, 'quantity'> & { id: number }>(
    `SELECT id, base_quantity, kcal, protein, carbs, fat FROM food_item
     WHERE id IN (${ids.map(() => '?').join(', ')})`,
    ids,
  );
  const foodById = new Map(values.map((food) => [food.id, food]));
  return totalsOf(
    ingredients.map((item) => ({
      ...foodById.get(item.foodItemId)!,
      quantity: item.quantity,
    })),
  );
}

/**
 * Reads recipes with their ingredients and steps, sorted by name, the three
 * queries in one turn.
 */
async function readRecipes(db: Executor, where: string, params: SqlValue[]) {
  const { recipes, ingredients, steps } = await db.read(async (tx) => ({
    recipes: await tx.query<RecipeRow>(
      `SELECT id, name, servings, category, prep_minutes, cooking, notes, archived
       FROM recipe WHERE ${where}`,
      params,
    ),
    ingredients: await tx.query<IngredientRow>(
      `SELECT i.id, i.recipe_id, i.food_item_id, i.quantity, i.section,
              f.base_quantity, f.kcal, f.protein, f.carbs, f.fat
       FROM recipe_ingredient i JOIN food_item f ON f.id = i.food_item_id
       WHERE i.recipe_id IN (SELECT id FROM recipe WHERE ${where})
       ORDER BY i.position, i.id`,
      params,
    ),
    steps: await tx.query<StepRow>(
      `SELECT recipe_id, instruction FROM recipe_step
       WHERE recipe_id IN (SELECT id FROM recipe WHERE ${where})
       ORDER BY position, id`,
      params,
    ),
  }));

  const ingredientsOf = groupBy(ingredients, (item) => item.recipe_id);
  const stepsOf = groupBy(steps, (step) => step.recipe_id);
  return recipes
    .map((recipe): Recipe => {
      const own = ingredientsOf.get(recipe.id) ?? [];
      return {
        id: recipe.id,
        name: recipe.name,
        servings: recipe.servings,
        category: recipe.category,
        prepMinutes: recipe.prep_minutes,
        cooking: recipe.cooking,
        notes: recipe.notes,
        ingredients: own.map((item) => ({
          id: item.id,
          foodItemId: item.food_item_id,
          quantity: item.quantity,
          section: item.section,
        })),
        steps: (stepsOf.get(recipe.id) ?? []).map((step) => step.instruction),
        totals: totalsOf(own),
        archived: recipe.archived === 1,
      };
    })
    .sort(byName);
}

async function readRecipe(db: Executor, id: number) {
  const [recipe] = await readRecipes(db, 'id = ?', [id]);
  return recipe;
}

/**
 * Every recipe sorted by name as a French reader expects, archived ones
 * included: the screens hide them.
 */
export async function listRecipes(db: Executor) {
  return readRecipes(db, '1 = 1', []);
}

/**
 * The recipes of `ids` a journal line can take: not archived, unless a meal
 * already logged them (editing that meal must keep working).
 */
export async function loggableRecipes(db: Executor, ids: number[]) {
  if (ids.length === 0) return new Map<number, Recipe>();
  const recipes = await readRecipes(
    db,
    `id IN (${ids.map(() => '?').join(', ')})
     AND (archived = 0 OR EXISTS (SELECT 1 FROM meal_item WHERE recipe_id = recipe.id))`,
    ids,
  );
  return new Map(recipes.map((recipe) => [recipe.id, recipe]));
}

/** Saves a recipe with its ingredients and steps at once. */
export async function createRecipe(db: Database, input: RecipeInput) {
  const recipe = validateRecipe(input);
  return db.transaction(async (tx) => {
    const ingredients = await checkIngredients(tx, input.ingredients, null);
    const { lastId } = await tx.run(
      `INSERT INTO recipe (name, servings, category, prep_minutes, cooking, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        recipe.name,
        recipe.servings,
        recipe.category,
        recipe.prepMinutes,
        recipe.cooking,
        recipe.notes,
      ],
    );
    await insertParts(tx, lastId, ingredients, recipe.steps);
    return readRecipe(tx, lastId);
  });
}

/**
 * Saves an edited recipe: its ingredients and steps are all replaced. An
 * archived recipe cannot change any more. The meals that logged it keep the
 * values of that day.
 */
export async function updateRecipe(
  db: Database,
  id: number,
  input: RecipeInput,
) {
  const recipe = validateRecipe(input);
  return db.transaction(async (tx) => {
    // Checked before the old ingredients go, so an archived food they hold
    // still counts as part of this recipe.
    const ingredients = await checkIngredients(tx, input.ingredients, id);
    const { changes } = await tx.run(
      `UPDATE recipe SET name = ?, servings = ?, category = ?, prep_minutes = ?, cooking = ?, notes = ?
       WHERE id = ? AND archived = 0`,
      [
        recipe.name,
        recipe.servings,
        recipe.category,
        recipe.prepMinutes,
        recipe.cooking,
        recipe.notes,
        id,
      ],
    );
    if (changes === 0) throw new DataError(GONE);
    await tx.run('DELETE FROM recipe_ingredient WHERE recipe_id = ?', [id]);
    await tx.run('DELETE FROM recipe_step WHERE recipe_id = ?', [id]);
    await insertParts(tx, id, ingredients, recipe.steps);
    return readRecipe(tx, id);
  });
}

/**
 * Archives a recipe instead of deleting it, so the meals that logged it keep
 * their link to it.
 */
export async function archiveRecipe(db: Executor, id: number) {
  const { changes } = await db.run(
    'UPDATE recipe SET archived = 1 WHERE id = ? AND archived = 0',
    [id],
  );
  if (changes === 0) throw new DataError(GONE);
  return readRecipe(db, id);
}
