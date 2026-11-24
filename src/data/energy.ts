import type { Executor } from '../db/database';
import { DAY_MS, endOfDay, startOfDay, toDateKey } from '../utils/dateKey';
import { slopePerDay } from '../utils/trend';
import { KCAL_PER_KG_LOST as KCAL_PER_KG } from './goals';

/** The days looked at: the last four weeks, today left out (not over yet). */
const WINDOW_DAYS = 28;
/** Below this, the average and the trend move too much to be trusted. */
const MIN_LOGGED_DAYS = 14;
const MIN_WEIGH_INS = 6;
const MIN_WEIGH_SPAN_DAYS = 14;

export interface WeighIn {
  /** Days since the start of the period, the hour as a fraction. */
  day: number;
  weight: number;
}

/** The expenditure measured from the journal, with what it is based on. */
export interface MeasuredExpenditure {
  kcal: number;
  loggedDays: number;
  weighIns: number;
}

/** A new goal first moves water and glycogen with the fat: two weeks of it. */
const SETTLING_DAYS = 14;

/**
 * Whether the four weeks measured hold the first two weeks of a goal. The
 * weight then moves by more than the fat: water and glycogen go first, so
 * the measure comes out too high while losing, too low while gaining.
 */
export function measureHoldsGoalStart(goalStart: Date, today = new Date()) {
  const first = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - WINDOW_DAYS,
  );
  return goalStart.getTime() + SETTLING_DAYS * DAY_MS > first.getTime();
}

/** Slope of the weight in kg per day, by least squares over the weigh-ins. */
export function weightTrend(weighIns: WeighIn[]) {
  return slopePerDay(
    weighIns.map(({ day, weight }) => ({ day, value: weight })),
  );
}

/**
 * Real daily expenditure from what was eaten and how the weight moved: the
 * average intake, plus the energy of the weight lost (or minus the weight
 * gained). Null when there are too few logged days or weigh-ins.
 */
export function estimateExpenditure(
  intakes: number[],
  weighIns: WeighIn[],
): number | null {
  if (intakes.length < MIN_LOGGED_DAYS || weighIns.length < MIN_WEIGH_INS) {
    return null;
  }
  // Calendar days: two weigh-ins a fortnight apart count as two weeks even
  // when the last one is typed a few minutes earlier in the day.
  const days = weighIns.map((w) => Math.floor(w.day));
  if (Math.max(...days) - Math.min(...days) < MIN_WEIGH_SPAN_DAYS) {
    return null;
  }
  const averageIntake =
    intakes.reduce((sum, kcal) => sum + kcal, 0) / intakes.length;
  const kcal = averageIntake - weightTrend(weighIns) * KCAL_PER_KG;
  return Math.round(kcal / 10) * 10;
}

/**
 * Measures the expenditure over the last four weeks of the journal. Days
 * without any logged meal are left out rather than counted as zero.
 */
export async function measureExpenditure(
  db: Executor,
  today = new Date(),
): Promise<MeasuredExpenditure | null> {
  const first = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - WINDOW_DAYS,
  );
  const last = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - 1,
  );
  const from = toDateKey(first);
  const to = toDateKey(last);

  const { intakes, weights } = await db.read(async (tx) => ({
    intakes: await tx.query<{ kcal: number }>(
      `SELECT sum(i.kcal) AS kcal FROM meal m JOIN meal_item i ON i.meal_id = m.id
       WHERE m.logged_at BETWEEN ? AND ? GROUP BY m.logged_at`,
      [from, to],
    ),
    weights: await tx.query<{ weight: number; logged_at: string }>(
      `SELECT weight, logged_at FROM weight_log
       WHERE logged_at >= ? AND logged_at < ? ORDER BY logged_at`,
      [startOfDay(from).toISOString(), endOfDay(to).toISOString()],
    ),
  }));

  const start = startOfDay(from).getTime();
  const weighIns = weights.map((row) => ({
    day: (new Date(row.logged_at).getTime() - start) / DAY_MS,
    weight: row.weight,
  }));
  const kcal = estimateExpenditure(
    intakes.map((row) => row.kcal),
    weighIns,
  );

  return kcal === null
    ? null
    : { kcal, loggedDays: intakes.length, weighIns: weighIns.length };
}
