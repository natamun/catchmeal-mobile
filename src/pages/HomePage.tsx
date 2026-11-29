import { useLayoutEffect, useMemo, useRef } from 'react';
import { Zap } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router';

import { DailyMealList } from '../components/home/DailyMealList';
import { DaySummary } from '../components/home/DaySummary';
import { QuickAddDialog } from '../components/home/QuickAddDialog';
import { TrainingDayCard } from '../components/home/TrainingDayCard';
import { useProfile } from '../components/profile/profileContext';
import { DateNavigator } from '../components/ui/DateNavigator';
import { useToast } from '../components/ui/toastContext';
import {
  effectiveTargetWeight,
  fatFreeMassOf,
  latestComposition,
} from '../data/composition';
import { goalsOn } from '../data/goals';
import { sumNutrition } from '../data/nutrition';
import { mealTotals } from '../data/types/meal';
import { STORED } from '../hooks/stored';
import { useDailyMeals } from '../hooks/useDailyMeals';
import { useListQuery, useQuery } from '../hooks/useQuery';
import {
  journalAddPath,
  journalPath,
  parseDateParam,
} from '../routing/journal';
import { toDateKey } from '../utils/dateKey';

/** The longest the screen waits for the new day. */
const CROSSFADE_WAIT_MS = 500;

/**
 * The journal of a day (?date= in the URL): calorie and macro progress with
 * the latest weigh-in (DaySummary), the four meal sections and the session.
 * Adding to a section and editing it each open their own page.
 */
export default function HomePage() {
  const { profile } = useProfile();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const dateParam = searchParams.get('date');
  const selectedDate = useMemo(() => parseDateParam(dateParam), [dateParam]);
  const showToast = useToast();
  const {
    meals,
    foodItems,
    recipes,
    batches,
    isReady,
    isLoading,
    loadError,
    retry,
  } = useDailyMeals(selectedDate);
  const unavailable = !isReady && !isLoading;
  const weighIns = useQuery(STORED.weighIns);
  const weightHistory = weighIns.data ?? null;
  const weightError = weighIns.hasError;
  // The goals of the day shown, not today's: a past day keeps its own.
  const goalHistory = useListQuery(STORED.goalHistory);
  const goals = goalsOn(goalHistory.items, toDateKey(selectedDate), {
    kcal: profile.dailyCalorieGoal,
    protein: profile.dailyProteinGoal,
    carbs: profile.dailyCarbsGoal,
    fat: profile.dailyFatGoal,
  });

  const dayTotals = sumNutrition(meals.map(mealTotals));
  const quickAddDialogRef = useRef<HTMLDialogElement>(null);

  // The crossfade captures the new day once it is drawn with its meals, not
  // while it is still read.
  const pendingDay = useRef<{ dateKey: string; drawn: () => void } | null>(
    null,
  );
  useLayoutEffect(() => {
    const pending = pendingDay.current;
    if (pending && !isLoading && pending.dateKey === toDateKey(selectedDate)) {
      pendingDay.current = null;
      pending.drawn();
    }
  });
  const changeDay = (date: Date) => {
    const go = () => void navigate(journalPath(date), { replace: true });
    if (!('startViewTransition' in document)) {
      go();
      return;
    }
    document.startViewTransition(
      () =>
        new Promise<void>((drawn) => {
          pendingDay.current?.drawn();
          pendingDay.current = { dateKey: toDateKey(date), drawn };
          setTimeout(drawn, CROSSFADE_WAIT_MS);
          go();
        }),
    );
  };

  const measured = weightHistory ? latestComposition(weightHistory) : null;
  const goalWeight = effectiveTargetWeight(
    profile,
    measured ? fatFreeMassOf(measured) : null,
  );

  return (
    <>
      <div className="animate-fade-in-up">
        <div className="flex flex-col gap-4 md:gap-6">
          <div className="flex flex-wrap justify-between gap-3">
            <DateNavigator value={selectedDate} onChange={changeDay} />
            <button
              type="button"
              onClick={() => quickAddDialogRef.current?.showModal()}
              title="Ajout rapide"
              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-theme-500 px-3 text-sm font-medium text-on-accent transition-colors hover:bg-theme-600 max-2xs:order-first max-2xs:w-full max-2xs:py-2.5 xs:px-4"
            >
              <Zap className="h-4 w-4" />
              <span className="hidden max-2xs:inline xs:inline">
                Ajout rapide
              </span>
            </button>
          </div>
          {/* Kept from one day to the next: the bars glide to the new day,
              the meals and the session crossfade (changeDay). */}
          <div className="flex flex-col gap-4 md:gap-6">
            <DaySummary
              consumed={Math.round(dayTotals.kcal)}
              goal={goals.kcal ?? 2000}
              protein={Math.round(dayTotals.protein)}
              proteinGoal={goals.protein ?? 150}
              carbs={Math.round(dayTotals.carbs)}
              carbsGoal={goals.carbs ?? 250}
              fat={Math.round(dayTotals.fat)}
              fatGoal={goals.fat ?? 65}
              isLoading={isLoading}
              unavailable={unavailable}
              weightHistory={weightHistory}
              weightError={weightError}
              goalWeight={goalWeight}
            />
            <DailyMealList
              meals={meals}
              foodItems={foodItems}
              recipes={recipes}
              batches={batches}
              isLoading={isLoading}
              loadError={loadError}
              onRetry={retry}
              onAdd={(mealType) =>
                void navigate(journalAddPath(mealType, selectedDate))
              }
            />
            <TrainingDayCard date={selectedDate} />
          </div>
        </div>
      </div>
      <QuickAddDialog
        dialogRef={quickAddDialogRef}
        date={selectedDate}
        onSaved={() => showToast('Ajouté au journal')}
      />
    </>
  );
}
