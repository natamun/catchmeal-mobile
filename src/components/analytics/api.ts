import * as stats from '../../data/stats';
import { getDatabase } from '../../db/appDatabase';

/**
 * One entry per day (calories, macros, weigh-in, goal) for the stats page.
 */
export async function getDashboard(from: string, to: string) {
  return stats.getDashboard(await getDatabase(), from, to);
}

/** The first day with a logged meal, a weigh-in or a session, if any. */
export async function getFirstDataDay() {
  return stats.getFirstDataDay(await getDatabase());
}
