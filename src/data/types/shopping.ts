/**
 * A line of the shopping list: a food with all its quantity in the food's
 * base unit, or a free text such as "Sacs poubelle". Checked means already
 * in the basket.
 */
export interface ShoppingItem {
  id: number;
  foodItemId: number | null;
  label: string | null;
  quantity: number | null;
  checked: boolean;
}

/**
 * Something to buy: a food with its quantity, or a text such as a line of a
 * recipe written freely ("sel, poivre").
 */
export type ShoppingFoodInput =
  { foodItemId: number; quantity: number } | { label: string };
