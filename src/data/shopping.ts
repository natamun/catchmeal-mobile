import type { Database, Executor } from '../db/database';
import { DataError } from './errors';
import type { ShoppingFoodInput, ShoppingItem } from './types/shopping';
import { checkNumber, checkText } from './validation';

const GONE = "Un des articles n'existe plus.";
const MAX_LINES = 200;
const AN_ID = { min: 0, exclusive: true, integer: true };

/** The longest text a line of the list can have. */
export const SHOPPING_LABEL_MAX = 120;

interface ShoppingRow {
  id: number;
  food_item_id: number | null;
  label: string | null;
  quantity: number | null;
  checked: number;
}

const toItem = (row: ShoppingRow): ShoppingItem => ({
  id: row.id,
  foodItemId: row.food_item_id,
  label: row.label,
  quantity: row.quantity,
  checked: row.checked === 1,
});

/** Every line of the list, in the order they were added. */
export async function listShopping(db: Executor) {
  const rows = await db.query<ShoppingRow>(
    'SELECT id, food_item_id, label, quantity, checked FROM shopping_item ORDER BY id',
  );
  return rows.map(toItem);
}

/** A list of line ids, each one a positive integer. */
function checkIds(ids: unknown) {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new DataError(GONE);
  }
  return ids.map((id) => checkNumber(id, 'article', AN_ID));
}

/** A text as compared to the others: case and spaces left aside. */
const textKey = (text: string) =>
  text.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr-FR');

type CheckedLine = { foodItemId: number; quantity: number } | { label: string };

/** A line to buy checked and cleaned: a food with its quantity, or a text. */
function checkLine(line: unknown): CheckedLine {
  const fields = (line ?? {}) as Partial<
    Record<'foodItemId' | 'quantity' | 'label', unknown>
  >;
  if (fields.label !== undefined) {
    return { label: checkText(fields.label, 'article', SHOPPING_LABEL_MAX) };
  }
  return {
    foodItemId: checkNumber(fields.foodItemId, 'aliment', AN_ID),
    quantity: checkNumber(fields.quantity, 'quantité', {
      min: 0,
      exclusive: true,
      max: 100000,
    }),
  };
}

/**
 * Adds foods and texts to buy, in the order given. A food already on the
 * list gets the quantity added, whatever it is for, and goes back to buy if
 * it was checked; so does a text already there, kept once (case and spaces
 * aside).
 */
export async function addFoodsToShopping(
  db: Database,
  lines: ShoppingFoodInput[],
) {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new DataError('Aucun aliment à ajouter.');
  }
  if (lines.length > MAX_LINES) {
    throw new DataError(`${MAX_LINES} articles maximum à la fois.`);
  }
  const checked = lines.map(checkLine);

  await db.transaction(async (tx) => {
    const ids = [
      ...new Set(
        checked.flatMap((line) =>
          'foodItemId' in line ? [line.foodItemId] : [],
        ),
      ),
    ];
    const found =
      ids.length === 0
        ? []
        : await tx.query<{ id: number }>(
            `SELECT id FROM food_item WHERE id IN (${ids.map(() => '?').join(', ')})`,
            ids,
          );
    if (found.length !== ids.length) {
      throw new DataError("Un des aliments n'existe plus.");
    }
    const texts = await tx.query<{ id: number; label: string }>(
      'SELECT id, label FROM shopping_item WHERE label IS NOT NULL',
    );
    const textIds = new Map(texts.map((row) => [textKey(row.label), row.id]));

    for (const line of checked) {
      if ('label' in line) {
        const id = textIds.get(textKey(line.label));
        if (id !== undefined) {
          await tx.run('UPDATE shopping_item SET checked = 0 WHERE id = ?', [
            id,
          ]);
        } else {
          const { lastId } = await tx.run(
            'INSERT INTO shopping_item (label) VALUES (?)',
            [line.label],
          );
          textIds.set(textKey(line.label), lastId);
        }
        continue;
      }
      await tx.run(
        `INSERT INTO shopping_item (food_item_id, quantity) VALUES (?, ?)
         ON CONFLICT (food_item_id) DO UPDATE
         SET quantity = quantity + excluded.quantity, checked = 0`,
        [line.foodItemId, line.quantity],
      );
    }
  });
  return listShopping(db);
}

/** Adds a free text to buy, such as "Sacs poubelle". */
export async function addLabelToShopping(db: Executor, label: string) {
  await db.run('INSERT INTO shopping_item (label) VALUES (?)', [
    checkText(label, 'article', SHOPPING_LABEL_MAX),
  ]);
  return listShopping(db);
}

/** Marks lines as in the basket, or back to buy. */
export async function setShoppingChecked(
  db: Executor,
  ids: number[],
  checked: boolean,
) {
  const lines = checkIds(ids);
  const { changes } = await db.run(
    `UPDATE shopping_item SET checked = ? WHERE id IN (${lines.map(() => '?').join(', ')})`,
    [checked ? 1 : 0, ...lines],
  );
  if (changes === 0) throw new DataError(GONE);
  return listShopping(db);
}

/** Removes lines from the list. */
export async function removeShoppingItems(db: Executor, ids: number[]) {
  const lines = checkIds(ids);
  await db.run(
    `DELETE FROM shopping_item WHERE id IN (${lines.map(() => '?').join(', ')})`,
    lines,
  );
  return listShopping(db);
}

/** Removes the lines already in the basket. */
export async function removeCheckedShopping(db: Executor) {
  await db.run('DELETE FROM shopping_item WHERE checked = 1');
  return listShopping(db);
}

/** Empties the list. */
export async function clearShopping(db: Executor) {
  await db.run('DELETE FROM shopping_item');
  return listShopping(db);
}
