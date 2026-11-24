import { describe, expect, it } from 'vitest';

import { groupBy } from './groupBy';

describe('groupBy', () => {
  it('gathers the rows of each parent in the order they came', () => {
    const rows = [
      { parent: 2, name: 'a' },
      { parent: 1, name: 'b' },
      { parent: 2, name: 'c' },
      { parent: 3, name: 'd' },
      { parent: 1, name: 'e' },
    ];

    const groups = groupBy(rows, (row) => row.parent);

    expect([...groups.keys()]).toEqual([2, 1, 3]);
    expect(groups.get(1)?.map((row) => row.name)).toEqual(['b', 'e']);
    expect(groups.get(2)?.map((row) => row.name)).toEqual(['a', 'c']);
    expect(groups.get(3)?.map((row) => row.name)).toEqual(['d']);
  });

  it('gives no group to a parent without rows', () => {
    expect(groupBy([], () => 1).size).toBe(0);
    expect(
      groupBy([{ parent: 1 }], (row) => row.parent).get(2),
    ).toBeUndefined();
  });
});
