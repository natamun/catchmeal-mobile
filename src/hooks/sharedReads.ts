import { getDataVersion } from '../data/changes';

/** A read of stored data, and the key the screens share it under. */
export interface StoredRead<T> {
  key: string;
  read: () => Promise<T>;
}

/** One read, as the screens share it. */
interface Entry {
  version: number;
  promise: Promise<unknown>;
  /** Set once the read ends well, so a screen opened later shows it at once. */
  result?: { value: unknown };
  failed?: boolean;
}

/** More than the screens ever use at once: the oldest reads are let go. */
const MAX_ENTRIES = 40;

const entries = new Map<string, Entry>();

/**
 * Reads `key` once for every screen that asks for it at the same version of
 * the data: the read already running or done at this version, or a new one.
 * A failed read is not kept, so asking again tries again.
 */
export function readShared<T>({ key, read }: StoredRead<T>): Promise<T> {
  const version = getDataVersion();
  const cached = entries.get(key);
  if (cached && cached.version === version && !cached.failed) {
    return cached.promise as Promise<T>;
  }
  const entry: Entry = { version, promise: read() };
  entry.promise.then(
    (value) => {
      entry.result = { value };
    },
    () => {
      entry.failed = true;
    },
  );
  entries.delete(key);
  entries.set(key, entry);
  if (entries.size > MAX_ENTRIES) {
    const [oldest] = entries.keys();
    entries.delete(oldest);
  }
  return entry.promise as Promise<T>;
}

/** The value of `key`, when it was read already at this version of the data. */
export function peekShared<T>(key: string): { value: T } | undefined {
  const cached = entries.get(key);
  return cached?.version === getDataVersion()
    ? (cached.result as { value: T } | undefined)
    : undefined;
}
