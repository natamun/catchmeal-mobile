/**
 * One bar of the calorie chart: the average of a group of days. `from` and
 * `date` are its first and last day (DD-MM).
 */
export type DataGraph = {
  from: string;
  date: string;
  /** Days of the group with a logged meal. */
  loggedDays: number;
  /** The bar is today alone, a day not over yet. */
  inProgress: boolean;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};

/**
 * A bar split by macro: its calories are shared between protein, carbs and fat
 * in proportion to their calories (4, 4 and 9 kcal per gram). `otherKcal` holds
 * the calories of a bar without any macro.
 */
export type KcalPoint = DataGraph & {
  proteinKcal: number;
  carbsKcal: number;
  fatKcal: number;
  otherKcal: number;
};

/** How many days one bar groups: 1, 7 or 14. */
export type Grain = 'day' | 'week' | 'biWeek';

export type NumericKey =
  'totalKcal' | 'totalProtein' | 'totalCarbs' | 'totalFat';
