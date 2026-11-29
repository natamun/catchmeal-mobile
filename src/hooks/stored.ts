import { getFirstDataDay } from '../components/analytics/api';
import {
  listExercises,
  listTemplates,
  listWorkouts,
} from '../components/fitness/api';
import { listFoodItems, listFoodUsage } from '../components/food/api';
import { listMeals } from '../components/meal/api';
import { getWeightHistory, listGoalHistory } from '../components/profile/api';
import {
  listBatches,
  listLeftovers,
  listRecipes,
} from '../components/recipe/api';
import { listShopping } from '../components/shopping/api';
import type { StoredRead } from './sharedReads';

const stored = <T>(key: string, read: () => Promise<T>): StoredRead<T> => ({
  key,
  read,
});

/**
 * The lists of the stored data the screens read, each under the one key its
 * reads are shared by (see useQuery and readShared).
 */
export const STORED = {
  foods: stored('foods', listFoodItems),
  foodUsage: stored('foodUsage', listFoodUsage),
  libraryMeals: stored('libraryMeals', () => listMeals(false)),
  recipes: stored('recipes', listRecipes),
  batches: stored('batches', listBatches),
  leftovers: stored('leftovers', listLeftovers),
  exercises: stored('exercises', listExercises),
  templates: stored('templates', listTemplates),
  workouts: stored('workouts', listWorkouts),
  weighIns: stored('weighIns', getWeightHistory),
  goalHistory: stored('goalHistory', listGoalHistory),
  shopping: stored('shopping', listShopping),
  firstDataDay: stored('firstDataDay', getFirstDataDay),
};
