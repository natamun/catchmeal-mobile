import { useMemo, useState } from 'react';

import { AiContextCard } from '../components/analytics/AiContextCard';
import { CalorieChart } from '../components/analytics/CalorieChart';
import {
  MeasureChart,
  type MeasureKey,
} from '../components/analytics/MeasureChart';
import { lastDays } from '../components/analytics/period';
import { PeriodReport } from '../components/analytics/PeriodReport';
import { PeriodSelector } from '../components/analytics/PeriodSelector';
import {
  summarizePeriod,
  type PeriodSummary,
} from '../components/analytics/periodSummary';
import { WeeklySessionsChart } from '../components/analytics/WeeklySessionsChart';
import { useProfile } from '../components/profile/profileContext';
import type { DateRange } from '../components/ui/CalendarButton';
import { Card } from '../components/ui/Card';
import { LoadError } from '../components/ui/LoadError';
import type { Workout } from '../data/types/fitness';
import type { DashboardDay } from '../data/types/stats';
import { useDashboard } from '../hooks/useDashboard';
import { useFirstDataDay } from '../hooks/useFirstDataDay';
import { useTraining } from '../hooks/useTraining';
import { startOfDay, toDateKey } from '../utils/dateKey';

/** Under three weeks, the sessions chart holds one or two bars: the count says it all. */
const MIN_SESSIONS_CHART_DAYS = 21;

/** What the page shows of a period, kept while the next one is read. */
interface PeriodView {
  days: DashboardDay[];
  workouts: Workout[];
  from: string;
  to: string;
  period: DateRange;
  summary: PeriodSummary;
}

/**
 * Stats page: a period, the summary of it in one block, then the calorie,
 * measure and sessions charts, and a summary to ask an AI. The period starts
 * no earlier than the first day with data, so the days before the app was
 * used neither show as gaps nor lower the averages.
 */
export default function StatsPage() {
  const [period, setPeriod] = useState(() => lastDays(7));
  const [measure, setMeasure] = useState<MeasureKey>('weight');
  const firstDataDay = useFirstDataDay();
  const to = toDateKey(period.to);
  const chosenFrom = toDateKey(period.from);
  // A period wholly before the first data stays as chosen: empty, as it was.
  const from =
    firstDataDay !== null && chosenFrom < firstDataDay && firstDataDay <= to
      ? firstDataDay
      : chosenFrom;
  const shownPeriod = useMemo(
    () =>
      from === chosenFrom ? period : { ...period, from: startOfDay(from) },
    [from, chosenFrom, period],
  );
  const { days, isLoading, hasError, retry } = useDashboard(from, to);
  const training = useTraining(from, to);
  const { profile } = useProfile();
  const summary = useMemo(
    () => summarizePeriod(days, training.workouts, from, to, profile),
    [days, training.workouts, from, to, profile],
  );
  // While another period is read, the page keeps the one shown, which then
  // changes in place: the skeletons are only for the very first reading.
  const isReading = isLoading || training.isLoading;
  const view = useMemo(
    () => ({
      days,
      workouts: training.workouts,
      from,
      to,
      period: shownPeriod,
      summary,
    }),
    [days, training.workouts, from, to, shownPeriod, summary],
  );
  const [lastView, setLastView] = useState<PeriodView | null>(null);
  if (!isReading && lastView !== view) {
    setLastView(view);
  }
  const kept = isReading ? lastView : view;
  const isFirstReading = kept === null;
  const shown = kept ?? view;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PeriodSelector
        period={period}
        shownFrom={shownPeriod.from}
        onChange={setPeriod}
      />

      {hasError ? (
        <Card flush>
          <LoadError
            message="Impossible de charger les statistiques."
            onRetry={retry}
          />
        </Card>
      ) : (
        // Kept from one period to the next: the figures change in place and
        // the bars glide to their new height.
        <div className="flex flex-col gap-4 md:gap-6">
          <PeriodReport summary={shown.summary} isLoading={isFirstReading} />
          <CalorieChart
            days={shown.days}
            from={shown.from}
            to={shown.to}
            isLoading={isFirstReading}
          />
          <MeasureChart
            measure={measure}
            onMeasureChange={setMeasure}
            days={shown.days}
            period={shown.period}
            isLoading={isFirstReading}
          />
          {shown.summary.periodDays >= MIN_SESSIONS_CHART_DAYS && (
            <WeeklySessionsChart
              workouts={shown.workouts}
              from={shown.from}
              to={shown.to}
              isLoading={isFirstReading}
            />
          )}
          <AiContextCard
            from={from}
            to={to}
            days={days}
            firstDataDay={firstDataDay}
            isLoading={isLoading}
          />
        </div>
      )}
    </div>
  );
}
