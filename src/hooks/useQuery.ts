import { useEffect, useEffectEvent, useState } from 'react';

import { peekShared, readShared, type StoredRead } from './sharedReads';
import { useDataVersion } from './useDataVersion';

/** What a screen gets from a read of the stored data. */
export interface Query<T> {
  /** The latest value read, kept while it is read again; undefined before. */
  data: T | undefined;
  /** True until the first read ends, and again after `retry`. */
  isLoading: boolean;
  /** The last read failed. */
  hasError: boolean;
  retry: () => void;
}

interface State<T> {
  data: T | undefined;
  isSettled: boolean;
  hasError: boolean;
}

/**
 * Stored data read through readShared: the screens that need the same key at
 * once share one read, and a screen opened later shows it at once. It is read
 * again at each change of the data, or only when it is shown with
 * `live: false`, and keeps its value while it is read again. The key says
 * what is read: `read` may change between renders.
 */
export function useQuery<T>(
  { key, read }: StoredRead<T>,
  { live = true } = {},
): Query<T> {
  const version = useDataVersion();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State<T>>(() => {
    const ready = peekShared<T>(key);
    return {
      data: ready?.value,
      isSettled: ready !== undefined,
      hasError: false,
    };
  });
  const readLatest = useEffectEvent(read);
  // Changes with the data only when the screen follows it.
  const readAt = live ? version : 0;

  useEffect(() => {
    let cancelled = false;
    readShared({ key, read: () => readLatest() }).then(
      (data) => {
        if (cancelled) return;
        setState((prev) =>
          prev.isSettled && !prev.hasError && prev.data === data
            ? prev
            : { data, isSettled: true, hasError: false },
        );
      },
      () => {
        if (cancelled) return;
        setState((prev) => ({ ...prev, isSettled: true, hasError: true }));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key, readAt, attempt]);

  return {
    data: state.data,
    isLoading: !state.isSettled,
    hasError: state.hasError,
    retry: () => {
      setState((prev) => ({ ...prev, isSettled: false, hasError: false }));
      setAttempt((count) => count + 1);
    },
  };
}

const NONE: never[] = [];

/** A list read with useQuery, empty until it is read. */
export function useListQuery<T>(
  stored: StoredRead<T[]>,
  options?: { live?: boolean },
) {
  const { data, ...query } = useQuery(stored, options);
  return { items: data ?? NONE, ...query };
}
