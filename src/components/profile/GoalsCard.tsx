import { useRef, useState } from 'react';
import { TriangleAlert } from 'lucide-react';

import { fatFreeMassOf } from '../../data/composition';
import { goalStartWeighIn } from '../../data/goals';
import { formatKg, formatShortDate } from '../../utils/format';
import { Card } from '../ui/Card';
import { ChevronRow } from '../ui/ChevronRow';
import { PillTabs } from '../ui/PillTabs';
import { SelectDropdown } from '../ui/SelectDropdown';
import { Skeleton } from '../ui/Skeleton';
import type { Profile, WeightEntry } from './api';
import { GoalCalculation } from './GoalCalculation';
import { GoalDialog } from './GoalDialog';
import { GoalHero } from './GoalHero';
import { GOAL_TYPE_OPTIONS } from './goalTypes';
import { formatMeasure } from './measures';
import type { Goals } from './useGoals';

interface Props {
  goals: Goals;
  profile: Profile;
  /** Every weigh-in, the latest first, or null while they are read. */
  history: WeightEntry[] | null;
  onUpdate: (partial: Partial<Profile>) => void;
}

/**
 * The goal type and its weekly pace, both changed in place: the type in a
 * full-width select, the pace as pills from slowest to fastest, with what it
 * means in kg for the latest weight.
 */
function GoalPicker({
  goals,
  weight,
}: {
  goals: Goals;
  weight: number | undefined;
}) {
  const paces = [...goals.paces].sort((a, b) => a - b);
  const weeklyKg =
    weight === undefined || goals.pace === 0
      ? null
      : Math.round(weight * goals.pace) / 100;
  return (
    <div className="flex flex-col gap-2">
      <SelectDropdown
        title="Objectif"
        value={goals.goalType}
        options={GOAL_TYPE_OPTIONS}
        onChange={(value) => void goals.saveGoalType(value)}
      />
      {paces.length > 1 && (
        <PillTabs
          name="goal-pace"
          options={paces.map((pace) => ({
            value: String(pace),
            label: `${pace.toLocaleString('fr-FR')} %`,
          }))}
          value={String(goals.pace)}
          onChange={(value) => void goals.savePace(value)}
          fill
        />
      )}
      {weeklyKg !== null && (
        <p className="text-xs text-theme-600">
          ≈ {formatKg(weeklyKg)} kg par semaine
        </p>
      )}
    </div>
  );
}

/** Current goals against recommended ones, when there are some. */
function GoalsTable({ goals }: { goals: Goals }) {
  const hasRecommendation = goals.recommendation !== null;
  return (
    <table className="w-full text-sm tabular-nums">
      <thead>
        <tr className="text-xs text-theme-600">
          <th className="pb-2 text-left font-medium" />
          <th className="pb-2 text-right font-medium">Actuel</th>
          {hasRecommendation && (
            <th className="pb-2 text-right font-medium">Recommandé</th>
          )}
        </tr>
      </thead>
      <tbody className="divide-y divide-theme-100">
        {goals.rows.map(({ label, unit, goal, recommended }) => (
          <tr key={label}>
            <td className="py-2.5 text-theme-700">{label}</td>
            <td className="py-2.5 text-right font-semibold text-theme-800">
              {formatMeasure(goal, unit)}
            </td>
            {hasRecommendation && (
              <td className="py-2.5 text-right font-semibold text-accent-2">
                {formatMeasure(recommended, unit)}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * The goal card (see useGoals): what is left to reach the target, the way
 * from the start to it, the current goals against the recommended ones, and
 * how they are computed, folded. The goal type and pace change in place; the
 * target and the daily goals in a dialog.
 */
/** Body fat of a weigh-in in %, told or deduced from the fat-free mass. */
function bodyFatOf(entry: WeightEntry): number | null {
  const lean = fatFreeMassOf(entry);
  return lean === null
    ? null
    : Math.round(((entry.weight - lean) / entry.weight) * 1000) / 10;
}

export function GoalsCard({ goals, profile, history, onUpdate }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [openCount, setOpenCount] = useState(0);
  const latest = history?.[0];
  const began = goals.goalBegan;
  const start = history && began ? goalStartWeighIn(history, began) : undefined;
  const target = goals.targetWeight;
  const hasBar =
    start !== undefined &&
    latest !== undefined &&
    target !== null &&
    start.weight !== target;
  const aim =
    [
      goals.aimText,
      goals.reachDate ? `vers le ${formatShortDate(goals.reachDate)}` : null,
    ]
      .filter(Boolean)
      .join(', ') || null;

  const openDialog = () => {
    setOpenCount((count) => count + 1);
    dialogRef.current?.showModal();
  };

  return (
    <>
      <Card title="Mon objectif">
        {goals.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <div className="-mb-3 flex flex-col gap-4">
            {goals.recommendation && hasBar && !goals.isReached && (
              <GoalHero
                start={start.weight}
                current={latest.weight}
                target={target}
                reachDate={goals.reachDate}
                startFat={bodyFatOf(start)}
                currentFat={bodyFatOf(latest)}
                targetFatText={goals.targetFatText}
              />
            )}
            <GoalPicker goals={goals} weight={latest?.weight} />
            {!goals.recommendation && (
              <p className="text-sm text-theme-600">
                Complétez votre profil et ajoutez une pesée pour obtenir des
                recommandations.
              </p>
            )}
            {goals.recommendation &&
              goals.remainingHead &&
              !(hasBar && !goals.isReached) && (
                <div className="flex flex-col gap-3">
                  <p className="text-2xl font-bold text-theme-800">
                    {goals.remainingHead}
                  </p>
                  {aim && <p className="text-sm text-theme-600">{aim}</p>}
                </div>
              )}
            {goals.bodyFatHint && (
              <p className="text-sm text-theme-600">{goals.bodyFatHint}</p>
            )}
            {goals.alertText && (
              <p className="flex gap-2 rounded-lg border border-theme-200 bg-theme-50 px-3 py-2 text-sm text-theme-800">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-theme-600" />
                {goals.alertText}
              </p>
            )}
            <GoalsTable goals={goals} />
            <div className="flex flex-col">
              <ChevronRow label="Modifier les objectifs" onClick={openDialog} />
              {goals.calculation && (
                <GoalCalculation
                  calculation={goals.calculation}
                  notes={[goals.waterNote, goals.limitNote]}
                />
              )}
            </div>
          </div>
        )}
      </Card>

      <GoalDialog
        dialogRef={dialogRef}
        openCount={openCount}
        profile={profile}
        onUpdate={onUpdate}
      />
    </>
  );
}
