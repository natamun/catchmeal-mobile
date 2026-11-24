/**
 * The rows of a child table by the id of their parent, each list in the order
 * the rows came: one pass over them, instead of a filter for each parent.
 */
export function groupBy<T>(
  rows: readonly T[],
  keyOf: (row: T) => number,
): Map<number, T[]> {
  const groups = new Map<number, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const group = groups.get(key);
    if (group) {
      group.push(row);
    } else {
      groups.set(key, [row]);
    }
  }
  return groups;
}
