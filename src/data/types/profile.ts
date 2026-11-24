import type { GoalType } from '../goals';

/** The body measures and daily goals of the person using the app. */
export interface Profile {
  height: number | null;
  targetWeight: number | null;
  /** Target share of body fat in %; it sets the target weight when known. */
  targetBodyFat: number | null;
  dailyCalorieGoal: number | null;
  dailyProteinGoal: number | null;
  dailyCarbsGoal: number | null;
  dailyFatGoal: number | null;
  gender: string | null;
  birthDate: string | null;
  activityLevel: string | null;
  goalType: GoalType | null;
  /** Weekly pace picked for the goal, in % of the body weight. */
  goalPace: number | null;
  theme: string | null;
  /** Whether losing weight warns when the fat-free mass falls too fast. */
  leanLossAlert: boolean;
}

/**
 * Fields to change in the profile; the fields left out stay as they are, and
 * null clears a measure or a goal.
 */
export interface UpdateProfileInput {
  height?: number | null;
  targetWeight?: number | null;
  targetBodyFat?: number | null;
  dailyCalorieGoal?: number | null;
  dailyProteinGoal?: number | null;
  dailyCarbsGoal?: number | null;
  dailyFatGoal?: number | null;
  gender?: string | null;
  birthDate?: string | null;
  activityLevel?: string | null;
  goalType?: GoalType | null;
  goalPace?: number | null;
  theme?: string | null;
  leanLossAlert?: boolean;
}

export interface WeightEntry {
  id: number;
  weight: number;
  bodyFat: number | null;
  fatFreeMass: number | null;
  bodyWater: number | null;
  muscleMass: number | null;
  loggedAt: string;
}

export interface LogWeightInput {
  weight: number;
  bodyFat: number | null;
  fatFreeMass: number | null;
  bodyWater: number | null;
  muscleMass: number | null;
}
