import { useEffect, useState } from 'react';

import { getFirstDataDay } from '../components/analytics/api';
import { useDataVersion } from './useDataVersion';

/**
 * The first day (YYYY-MM-DD) the app holds a meal, a weigh-in or a session,
 * read again at each change of the data: null while it holds none, or while
 * it is first read or could not be read.
 */
export function useFirstDataDay() {
  const version = useDataVersion();
  const [day, setDay] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getFirstDataDay(controller.signal)
      .then(setDay)
      // Without it, the stats keep the whole period: nothing to show.
      .catch(() => undefined);
    return () => controller.abort();
  }, [version]);

  return day;
}
