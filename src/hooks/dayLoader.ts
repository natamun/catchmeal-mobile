/** What the loader tells the screen about a day it read. */
interface DayLoaderEvents<T> {
  loaded: (day: string, value: T) => void;
  failed: (day: string) => void;
}

/**
 * Reads the days of the journal, each one once at a time, and remembers those
 * read since the last change of the data. A change that comes while a day is
 * being read makes that read out of date: the day does not count as read, and
 * the day shown is read again as soon as its read ends.
 */
export function createDayLoader<T>(
  read: (day: string) => Promise<T>,
  events: DayLoaderEvents<T>,
) {
  let isStopped = false;
  const loaded = new Set<string>();
  const pending = new Set<string>();
  const stale = new Set<string>();
  /** Grows at each change: a read started before one is out of date. */
  let generation = 0;

  function load(day: string) {
    if (pending.has(day)) return;
    pending.add(day);
    const startedAt = generation;
    read(day)
      .then((value) => {
        if (isStopped) return;
        if (startedAt === generation) loaded.add(day);
        events.loaded(day, value);
      })
      .catch(() => {
        if (!isStopped) events.failed(day);
      })
      .finally(() => {
        if (isStopped) return;
        pending.delete(day);
        if (stale.delete(day)) load(day);
      });
  }

  return {
    /** Reads the day, unless it is being read already. */
    load,
    /** Reads the day, unless it was read since the last change. */
    show(day: string) {
      if (!loaded.has(day)) load(day);
    },
    /**
     * After a change of the data: every day read is out of date, and `day`,
     * the one shown, is read again, now or once its current read ends.
     */
    changed(day: string) {
      generation += 1;
      loaded.clear();
      if (pending.has(day)) {
        stale.add(day);
      } else {
        load(day);
      }
    },
    /** Stops for good: what is still being read is dropped. */
    stop() {
      isStopped = true;
    },
  };
}
