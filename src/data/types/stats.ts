/**
 * One day of stats, with null when nothing was logged. goalKcal and
 * goalProtein are the goals in force that day.
 */
export type DashboardDay = {
  day: string;
  totalKcal: number | null;
  totalProtein: number | null;
  totalCarbs: number | null;
  totalFat: number | null;
  weight: number | null;
  bodyFat: number | null;
  fatFreeMass: number | null;
  bodyWater: number | null;
  muscleMass: number | null;
  goalKcal: number | null;
  goalProtein: number | null;
  objective: string | null;
};
