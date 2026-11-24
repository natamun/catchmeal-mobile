/**
 * One collator for the whole app: `localeCompare` with a locale builds a new
 * one at each comparison, and gives the same order.
 */
const FRENCH = new Intl.Collator('fr', { sensitivity: 'base' });

/** Sorts by name as a French reader expects, case and accents aside. */
export const byName = (a: { name: string }, b: { name: string }) =>
  FRENCH.compare(a.name, b.name);
