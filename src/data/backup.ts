import type { Database, Executor, SqlValue } from '../db/database';
import { DataError } from './errors';

const APP = 'CatCHMeal';

/**
 * Version of the file layout. A newer app keeps reading older files; an older
 * app refuses a newer file instead of guessing.
 */
export const BACKUP_FORMAT = 14;

/** The format that added the fitness tables. */
const FITNESS_FORMAT = 2;
/** The format that added the favorite sessions and the session names. */
const TEMPLATES_FORMAT = 3;
/** The format that added the recipes. */
const RECIPES_FORMAT = 7;
/** The format that added the shopping list. */
const SHOPPING_FORMAT = 8;
/** The format that logs cardio in sets. */
const CARDIO_SETS_FORMAT = 9;
// Format 10 added the sections of a recipe's ingredients: an older file has
// none, which restores as null. Format 11 added the notes of an exercise, null
// in an older file.
/** The format that added the batches of a recipe and the leftovers. */
const BATCHES_FORMAT = 12;
/** The format that keeps the calories and macros of each batch. */
const BATCH_TOTALS_FORMAT = 13;
// Format 14 added the lines of a recipe or a batch written as a text: an
// older file has only foods, whose label restores as null.

/** The stored columns of each table, in the order rows are restored. */
const TABLES = {
  profile: [
    'height',
    'target_weight',
    'target_body_fat',
    'daily_calorie_goal',
    'daily_protein_goal',
    'daily_carbs_goal',
    'daily_fat_goal',
    'gender',
    'birth_date',
    'activity_level',
    'goal_type',
    'goal_pace',
    'theme',
    'lean_loss_alert',
  ],
  food_item: [
    'id',
    'name',
    'brand',
    'barcode',
    'base_quantity',
    'base_unit',
    'kcal',
    'protein',
    'carbs',
    'fat',
    'portion_quantity',
    'portion_name',
    'archived',
  ],
  recipe: [
    'id',
    'name',
    'servings',
    'category',
    'prep_minutes',
    'cooking',
    'notes',
    'archived',
  ],
  recipe_ingredient: [
    'id',
    'recipe_id',
    'food_item_id',
    'label',
    'position',
    'quantity',
    'section',
  ],
  recipe_step: ['id', 'recipe_id', 'position', 'instruction'],
  batch: [
    'id',
    'recipe_id',
    'cooked_on',
    'servings',
    'adapted',
    'discarded',
    'kcal',
    'protein',
    'carbs',
    'fat',
  ],
  batch_ingredient: [
    'id',
    'batch_id',
    'food_item_id',
    'label',
    'position',
    'quantity',
    'section',
  ],
  shopping_item: ['id', 'food_item_id', 'label', 'quantity', 'checked'],
  meal: ['id', 'name', 'type_meal', 'logged_at', 'source_meal_id'],
  meal_item: [
    'id',
    'meal_id',
    'food_item_id',
    'recipe_id',
    'batch_id',
    'quantity',
    'kcal',
    'protein',
    'carbs',
    'fat',
  ],
  weight_log: [
    'id',
    'weight',
    'body_fat',
    'fat_free_mass',
    'body_water',
    'muscle_mass',
    'logged_at',
  ],
  goal_setting: [
    'id',
    'daily_calories',
    'daily_protein',
    'daily_carbs',
    'daily_fat',
    'objective',
    'start_date',
  ],
  exercise: ['id', 'name', 'kind', 'met', 'notes', 'archived'],
  workout: ['id', 'performed_on', 'name', 'duration_minutes'],
  workout_exercise: [
    'id',
    'workout_id',
    'exercise_id',
    'position',
    'duration_minutes',
    'speed_kmh',
    'incline_percent',
  ],
  workout_set: ['id', 'workout_exercise_id', 'position', 'reps', 'weight_kg'],
  cardio_set: [
    'id',
    'workout_exercise_id',
    'position',
    'duration_minutes',
    'speed_kmh',
    'incline_percent',
    'resistance',
  ],
  workout_template: ['id', 'name'],
  workout_template_exercise: [
    'id',
    'template_id',
    'exercise_id',
    'position',
    'duration_minutes',
    'speed_kmh',
    'incline_percent',
  ],
} as const;

type Table = keyof typeof TABLES;
type Row = Record<string, SqlValue>;

/** Every table but the one-row profile, which is updated, not inserted. */
const LIST_TABLES = [
  'food_item',
  'recipe',
  'recipe_ingredient',
  'recipe_step',
  'batch',
  'batch_ingredient',
  'shopping_item',
  'meal',
  'meal_item',
  'weight_log',
  'goal_setting',
  'exercise',
  'workout',
  'workout_exercise',
  'workout_set',
  'cardio_set',
  'workout_template',
  'workout_template_exercise',
] as const satisfies readonly Table[];

type ListTable = (typeof LIST_TABLES)[number];

/** The tables a file of the first format did not have yet. */
const FITNESS_TABLES: readonly ListTable[] = [
  'exercise',
  'workout',
  'workout_exercise',
  'workout_set',
  'cardio_set',
  'workout_template',
  'workout_template_exercise',
];

/** The tables a file of the second format did not have yet. */
const TEMPLATE_TABLES: readonly ListTable[] = [
  'workout_template',
  'workout_template_exercise',
];

/** The tables a file before the seventh format did not have yet. */
const RECIPE_TABLES: readonly ListTable[] = [
  'recipe',
  'recipe_ingredient',
  'recipe_step',
];

/** The tables a file before the twelfth format did not have yet. */
const BATCH_TABLES: readonly ListTable[] = ['batch', 'batch_ingredient'];

const without = (excluded: readonly ListTable[]) =>
  LIST_TABLES.filter((table) => !excluded.includes(table));

/** The tables a file holds, by its format. */
function tablesIn(backup: Pick<Backup, 'format'>): readonly ListTable[] {
  const missing = [
    ...(backup.format < FITNESS_FORMAT ? FITNESS_TABLES : []),
    ...(backup.format < TEMPLATES_FORMAT ? TEMPLATE_TABLES : []),
    ...(backup.format < RECIPES_FORMAT ? RECIPE_TABLES : []),
    ...(backup.format < SHOPPING_FORMAT ? ['shopping_item' as const] : []),
    ...(backup.format < CARDIO_SETS_FORMAT ? ['cardio_set' as const] : []),
    ...(backup.format < BATCHES_FORMAT ? BATCH_TABLES : []),
  ];
  return without(missing);
}

/**
 * The tables a restore replaces. A file from before the fitness tab leaves
 * them all as they are; a later one replaces the exercises, so the favorites
 * made of them go too, even when the file has none. The recipes, their
 * batches and the shopping list are made of the foods, so they are always
 * replaced, emptied by a file from before them.
 */
function tablesRestored(backup: Pick<Backup, 'format'>): readonly ListTable[] {
  return backup.format < FITNESS_FORMAT ? without(FITNESS_TABLES) : LIST_TABLES;
}

/** The content of a backup file. */
export interface Backup {
  app: typeof APP;
  format: number;
  exportedAt: string;
  profile: Row;
  food_item: Row[];
  meal: Row[];
  meal_item: Row[];
  weight_log: Row[];
  goal_setting: Row[];
  /** The recipe tables, missing from the files before the seventh format. */
  recipe?: Row[];
  recipe_ingredient?: Row[];
  recipe_step?: Row[];
  /** The batches, missing from the files before the twelfth format. */
  batch?: Row[];
  batch_ingredient?: Row[];
  /** The shopping list, missing from the files before the eighth format. */
  shopping_item?: Row[];
  /** The fitness tables, missing from the files of the first format. */
  exercise?: Row[];
  workout?: Row[];
  workout_exercise?: Row[];
  workout_set?: Row[];
  /** The cardio sets, missing from the files before the ninth format. */
  cardio_set?: Row[];
  workout_template?: Row[];
  workout_template_exercise?: Row[];
}

/** What a restore brought back, for the confirmation message. */
export interface RestoreSummary {
  foodItems: number;
  meals: number;
  weighIns: number;
  workouts: number;
}

const NOT_A_BACKUP = "Ce fichier n'est pas une sauvegarde CatCHMeal.";

/** The `?` one statement may hold, as an older SQLite allows. */
const MAX_PARAMETERS = 999;

/**
 * Every row of the app, as stored, ready to be written to a file. The tables
 * are read in one turn, so a change saved meanwhile cannot leave a line
 * without the row it points to.
 */
export async function exportBackup(
  db: Executor,
  now = new Date(),
): Promise<Backup> {
  return db.read(async (tx) => {
    const read = (table: Table, where = '') =>
      tx.query<Row>(
        `SELECT ${TABLES[table].join(', ')} FROM ${table} ${where}`,
      );

    const [profile] = await read('profile', 'WHERE id = 1');
    const backup: Backup = {
      app: APP,
      format: BACKUP_FORMAT,
      exportedAt: now.toISOString(),
      profile,
      food_item: [],
      recipe: [],
      recipe_ingredient: [],
      recipe_step: [],
      batch: [],
      batch_ingredient: [],
      shopping_item: [],
      meal: [],
      meal_item: [],
      weight_log: [],
      goal_setting: [],
      exercise: [],
      workout: [],
      workout_exercise: [],
      workout_set: [],
      cardio_set: [],
      workout_template: [],
      workout_template_exercise: [],
    };
    for (const table of LIST_TABLES) {
      backup[table] = await read(table, 'ORDER BY id');
    }
    return backup;
  });
}

const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Reads a backup file. Throws a DataError for a file that is not a CatCHMeal
 * backup, or one written by a newer version of the app. The rows themselves
 * are checked by the database when they are restored.
 */
export function parseBackup(text: string): Backup {
  let content: unknown;
  try {
    content = JSON.parse(text);
  } catch {
    throw new DataError(NOT_A_BACKUP);
  }
  if (!isRow(content) || content.app !== APP) {
    throw new DataError(NOT_A_BACKUP);
  }
  if (typeof content.format !== 'number' || content.format > BACKUP_FORMAT) {
    throw new DataError(
      "Cette sauvegarde vient d'une version plus récente de l'app.",
    );
  }
  const backup = content as unknown as Backup;
  if (
    !isRow(backup.profile) ||
    tablesIn(backup).some((table) => {
      const rows = backup[table];
      return !Array.isArray(rows) || !rows.every(isRow);
    })
  ) {
    throw new DataError(NOT_A_BACKUP);
  }
  return backup;
}

/** The value of a column, or null when the file left it out. */
const valueOf = (row: Row, column: string): SqlValue => row[column] ?? null;

/**
 * The profile columns that cannot be empty, with the value a file from
 * before them gets: the fourth format added the alert, on by default.
 */
const PROFILE_DEFAULTS: Partial<Record<string, SqlValue>> = {
  lean_loss_alert: 1,
};

/**
 * The cardio of a file from before the sets, as migration 13 does: each line
 * becomes one set, and the favorites keep no values.
 */
async function cardioIntoSets(tx: Executor) {
  await tx.run(
    `INSERT INTO cardio_set (workout_exercise_id, position, duration_minutes, speed_kmh, incline_percent)
     SELECT id, 0, duration_minutes, speed_kmh, incline_percent FROM workout_exercise
     WHERE duration_minutes IS NOT NULL`,
  );
  await tx.run(
    'UPDATE workout_exercise SET duration_minutes = NULL, speed_kmh = NULL, incline_percent = NULL',
  );
  await tx.run(
    'UPDATE workout_template_exercise SET duration_minutes = NULL, speed_kmh = NULL, incline_percent = NULL',
  );
}

/**
 * The totals of the batches of a file from before they were kept, as
 * migration 17 does: from the values their foods have now.
 */
async function batchTotalsFromFoods(tx: Executor) {
  const sum = (column: string) =>
    `(SELECT COALESCE(SUM(f.${column} * (i.quantity / f.base_quantity)), 0)
      FROM batch_ingredient i JOIN food_item f ON f.id = i.food_item_id
      WHERE i.batch_id = batch.id)`;
  await tx.run(
    `UPDATE batch SET kcal = ${sum('kcal')}, protein = ${sum('protein')},
       carbs = ${sum('carbs')}, fat = ${sum('fat')}`,
  );
}

/**
 * Replaces all the data of the app with the backup, in one transaction: when
 * one row breaks a rule of the database, nothing changes. A file from before
 * the fitness tab leaves the exercises and sessions as they are.
 */
export async function restoreBackup(
  db: Database,
  backup: Backup,
): Promise<RestoreSummary> {
  try {
    await db.transaction(async (tx) => {
      const tables = tablesRestored(backup);
      for (const table of [...tables].reverse()) {
        await tx.run(`DELETE FROM ${table}`);
      }

      const profileColumns = TABLES.profile;
      await tx.run(
        `UPDATE profile SET ${profileColumns.map((c) => `${c} = ?`).join(', ')} WHERE id = 1`,
        profileColumns.map(
          (column) =>
            backup.profile[column] ?? PROFILE_DEFAULTS[column] ?? null,
        ),
      );

      // Each row is inserted after the rows it points to, so a broken link is
      // refused by its own INSERT. A meal made from another meal gets that link
      // once every meal is back. Many rows go in one statement: each statement
      // crosses from the app to SQLite.
      for (const table of tables) {
        const columns = TABLES[table];
        const rows = backup[table] ?? [];
        const perStatement = Math.floor(MAX_PARAMETERS / columns.length);
        const marks = `(${columns.map(() => '?').join(', ')})`;
        for (let start = 0; start < rows.length; start += perStatement) {
          const chunk = rows.slice(start, start + perStatement);
          await tx.run(
            `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${chunk.map(() => marks).join(', ')}`,
            chunk.flatMap((row) =>
              columns.map((column) =>
                table === 'meal' && column === 'source_meal_id'
                  ? null
                  : valueOf(row, column),
              ),
            ),
          );
        }
      }
      if (
        backup.format >= FITNESS_FORMAT &&
        backup.format < CARDIO_SETS_FORMAT
      ) {
        await cardioIntoSets(tx);
      }
      if (
        backup.format >= BATCHES_FORMAT &&
        backup.format < BATCH_TOTALS_FORMAT
      ) {
        await batchTotalsFromFoods(tx);
      }
      for (const meal of backup.meal) {
        if (valueOf(meal, 'source_meal_id') !== null) {
          await tx.run('UPDATE meal SET source_meal_id = ? WHERE id = ?', [
            valueOf(meal, 'source_meal_id'),
            valueOf(meal, 'id'),
          ]);
        }
      }
    });
  } catch (error) {
    if (error instanceof DataError) throw error;
    throw new DataError(
      'Cette sauvegarde est abîmée : aucune donnée n’a été modifiée.',
    );
  }

  return {
    foodItems: backup.food_item.length,
    meals: backup.meal.filter((meal) => meal.logged_at !== null).length,
    weighIns: backup.weight_log.length,
    workouts: backup.workout?.length ?? 0,
  };
}
