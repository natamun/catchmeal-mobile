import { describe, expect, it } from 'vitest';

import { notifyDataChanged } from '../data/changes';
import { peekShared, readShared } from './sharedReads';

/** A read that counts its calls and gives `value`, or fails. */
function counted<T>(key: string, value: T, fails = false) {
  const calls = { count: 0 };
  return {
    calls,
    stored: {
      key,
      read: () => {
        calls.count += 1;
        return fails
          ? Promise.reject(new Error('unreadable'))
          : Promise.resolve(value);
      },
    },
  };
}

describe('readShared', () => {
  it('reads once for every screen that asks at the same version', async () => {
    const { calls, stored } = counted('shared-once', ['a']);

    const [first, second] = await Promise.all([
      readShared(stored),
      readShared(stored),
    ]);

    expect(calls.count).toBe(1);
    expect(second).toBe(first);
  });

  it('reads again once the data changed', async () => {
    const { calls, stored } = counted('shared-change', ['a']);

    await readShared(stored);
    notifyDataChanged();
    await readShared(stored);

    expect(calls.count).toBe(2);
  });

  it('tries again after a failed read', async () => {
    const failing = counted('shared-failed', [], true);

    await expect(readShared(failing.stored)).rejects.toThrow('unreadable');
    await expect(readShared(failing.stored)).rejects.toThrow('unreadable');

    expect(failing.calls.count).toBe(2);
  });
});

describe('peekShared', () => {
  it('gives the value once it is read, and only at that version', async () => {
    const { stored } = counted('peek', ['a']);

    const reading = readShared(stored);
    expect(peekShared('peek')).toBeUndefined();
    await reading;
    expect(peekShared('peek')).toEqual({ value: ['a'] });
    notifyDataChanged();
    expect(peekShared('peek')).toBeUndefined();
  });

  it('lets the oldest reads go beyond what the screens use', async () => {
    for (let index = 0; index <= 40; index++) {
      await readShared(counted(`many-${index}`, index).stored);
    }

    expect(peekShared('many-0')).toBeUndefined();
    expect(peekShared('many-40')).toEqual({ value: 40 });
  });
});
