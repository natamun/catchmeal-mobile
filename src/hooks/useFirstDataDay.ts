import { STORED } from './stored';
import { useQuery } from './useQuery';

/**
 * The first day (YYYY-MM-DD) the app holds a meal, a weigh-in or a session,
 * read again at each change of the data: null while it holds none, or while
 * it is first read or could not be read (the stats then keep the whole
 * period: nothing to show).
 */
export function useFirstDataDay() {
  return useQuery(STORED.firstDataDay).data ?? null;
}
