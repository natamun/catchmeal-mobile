import type { GoalType } from '../../data/goals';

/** What the person aims at; the goals card adapts its pace and protein. */
export const GOAL_TYPE_OPTIONS: { value: GoalType; label: string }[] = [
  { value: 'LOSE_FAT', label: 'Perdre du gras' },
  { value: 'LOSE_WEIGHT', label: 'Perdre du poids' },
  { value: 'MAINTAIN', label: 'Maintenir' },
  { value: 'GAIN_MUSCLE', label: 'Prendre du muscle' },
];
