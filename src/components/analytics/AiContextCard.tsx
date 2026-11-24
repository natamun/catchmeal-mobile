import type { DashboardDay } from '../../data/types/stats';
import { toDateKey } from '../../utils/dateKey';
import { listWorkouts } from '../fitness/api';
import {
  getGoalStart,
  getMeasuredExpenditure,
  getWeightHistory,
} from '../profile/api';
import { useProfile } from '../profile/profileContext';
import { AiCard } from '../ui/AiCard';
import { buildAiContext, buildAiReview } from './aiContext';
import { getDashboard } from './api';

interface Props {
  from: string;
  to: string;
  days: DashboardDay[];
  /** The first day with data, where the review starts; null before any. */
  firstDataDay: string | null;
  isLoading?: boolean;
}

/**
 * Shares a text to paste into an AI chat: the weekly review of the whole
 * history (buildAiReview), or the period shown followed by the question to
 * ask (buildAiContext).
 */
export function AiContextCard({
  from,
  to,
  days,
  firstDataDay,
  isLoading = false,
}: Props) {
  const { profile } = useProfile();
  const text = async (kind: 'review' | 'period') => {
    const today = toDateKey(new Date());
    const reviewFrom = firstDataDay ?? today;
    const [measured, weighIns, workouts, goalStart, reviewDays] =
      await Promise.all([
        getMeasuredExpenditure().catch(() => null),
        getWeightHistory().catch(() => []),
        listWorkouts().catch(() => []),
        getGoalStart().catch(() => null),
        kind === 'review' ? getDashboard(reviewFrom, today) : days,
      ]);
    const shared = { profile, measured, weighIns, goalStart, workouts };
    return kind === 'review'
      ? buildAiReview({
          ...shared,
          from: reviewFrom,
          to: today,
          days: reviewDays,
        })
      : buildAiContext({ ...shared, from, to, days });
  };

  return (
    <AiCard
      shares={[
        { label: 'Bilan complet', text: () => text('review') },
        {
          label: 'Période affichée',
          text: () => text('period'),
          disabled: isLoading,
        },
      ]}
    />
  );
}
