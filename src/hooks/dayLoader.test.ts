import { describe, expect, it } from 'vitest';

import { createDayLoader } from './dayLoader';

/** A read the test answers itself, one day at a time. */
function setup() {
  const reads: {
    day: string;
    answer: (value: string) => void;
    fail: () => void;
  }[] = [];
  const events: string[] = [];
  const loader = createDayLoader(
    (day) =>
      new Promise<string>((resolve, reject) =>
        reads.push({ day, answer: resolve, fail: () => reject(new Error()) }),
      ),
    {
      loaded: (day, value) => events.push(`${day}:${value}`),
      failed: (day) => events.push(`${day}:failed`),
    },
  );
  // Lets the promises of a read settle.
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  return { loader, reads, events, settle };
}

describe('createDayLoader', () => {
  it('reads a day once, however often it is shown while read', async () => {
    const { loader, reads, events, settle } = setup();

    loader.show('2026-11-24');
    loader.show('2026-11-24');
    reads[0].answer('a');
    await settle();
    loader.show('2026-11-24');

    expect(reads).toHaveLength(1);
    expect(events).toEqual(['2026-11-24:a']);
  });

  it('reads the day shown again when a change comes while it is read', async () => {
    const { loader, reads, events, settle } = setup();

    loader.show('2026-11-24');
    loader.changed('2026-11-24');
    reads[0].answer('before the change');
    await settle();
    reads[1].answer('after the change');
    await settle();

    expect(reads.map(({ day }) => day)).toEqual(['2026-11-24', '2026-11-24']);
    expect(events.at(-1)).toBe('2026-11-24:after the change');
  });

  it('does not count a day read during a change as up to date', async () => {
    const { loader, reads, settle } = setup();

    loader.show('2026-11-23');
    loader.changed('2026-11-24');
    reads[0].answer('before the change');
    await settle();
    loader.show('2026-11-23');

    expect(reads.map(({ day }) => day)).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-23',
    ]);
  });

  it('forgets the days read once the data changes', async () => {
    const { loader, reads, settle } = setup();

    loader.show('2026-11-23');
    reads[0].answer('a');
    await settle();
    loader.changed('2026-11-24');
    loader.show('2026-11-23');

    expect(reads.map(({ day }) => day)).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-23',
    ]);
  });

  it('tells a failed read, which a later show reads again', async () => {
    const { loader, reads, events, settle } = setup();

    loader.show('2026-11-24');
    reads[0].fail();
    await settle();
    loader.show('2026-11-24');

    expect(events).toEqual(['2026-11-24:failed']);
    expect(reads).toHaveLength(2);
  });

  it('tells nothing more once stopped', async () => {
    const { loader, reads, events, settle } = setup();

    loader.show('2026-11-24');
    loader.stop();
    reads[0].answer('a');
    await settle();

    expect(events).toEqual([]);
  });
});
