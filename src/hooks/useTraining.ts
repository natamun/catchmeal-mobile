import { listWorkoutsBetween } from '../components/fitness/api';
import type { Workout } from '../data/types/fitness';
import { useQuery } from './useQuery';

const NONE: Workout[] = [];

/**
 * The training sessions between two days (YYYY-MM-DD), read again after any
 * change; none when they cannot be read.
 */
export function useTraining(from: string, to: string) {
  const query = useQuery({
    key: `workouts:${from}:${to}`,
    read: () => listWorkoutsBetween(from, to),
  });
  return {
    workouts: query.hasError ? NONE : (query.data ?? NONE),
    isLoading: query.isLoading,
  };
}
