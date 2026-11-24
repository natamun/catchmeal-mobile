import { useMemo, useState, type RefObject } from 'react';
import { Pencil } from 'lucide-react';

import type { Exercise, Workout } from '../../data/types/fitness';
import { middayOf, startOfDay } from '../../utils/dateKey';
import { formatKg, formatMinutes, formatShortDate } from '../../utils/format';
import { TimeLineChart } from '../analytics/TimeLineChart';
import { BaseDialog } from '../ui/BaseDialog';
import { SECONDARY_BUTTON_CLASS } from '../ui/buttonStyle';
import { InfoBubble } from '../ui/InfoBubble';
import { SHEET_BODY_CLASS, SheetSection } from '../ui/SheetSection';
import { StatTile as Tile } from '../ui/StatTile';
import { ExerciseNotes } from './ExerciseNotes';
import { describeValues } from './format';
import {
  cardioMinutes,
  strengthProgress,
  treadmillClimb,
  treadmillKm,
  type ProgressMetric,
} from './progress';
import { exerciseHistory, recordOf } from './records';

/** How many past sessions the sheet lists. */
const RECENT = 5;

const shortDay = (day: string) => formatShortDate(startOfDay(day));

const METRIC_NAMES: Record<ProgressMetric, string> = {
  max: 'Charge max',
  volume: 'Volume',
};

interface Props {
  dialogRef: RefObject<HTMLDialogElement | null>;
  exercise: Exercise | null;
  /** Changes at each opening, so a note left half typed starts again. */
  openCount: number;
  workouts: readonly Workout[];
  onEdit: (exercise: Exercise) => void;
}

/**
 * The logbook of one exercise: its note, its records or totals, the curve of the one
 * picked in the grid, its last sessions, and a way to rename or retype it.
 */
export function ExerciseSheet({
  dialogRef,
  exercise,
  openCount,
  workouts,
  onEdit,
}: Props) {
  // Read again only when the sessions, the exercise or the curve change: the
  // sheet stays mounted with the fitness tab.
  const history = useMemo(
    () => (exercise ? exerciseHistory(workouts, exercise.id) : []),
    [workouts, exercise],
  );
  const record = useMemo(
    () => (exercise?.kind === 'STRENGTH' ? recordOf(history) : null),
    [exercise, history],
  );
  const items = history.map(({ item }) => item);
  const minutes = items.reduce((sum, i) => sum + cardioMinutes(i), 0);
  const distance = items.reduce((sum, i) => sum + treadmillKm(i), 0);
  const climb = items.reduce((sum, i) => sum + treadmillClimb(i), 0);

  const [metric, setMetric] = useState<ProgressMetric>('max');
  const points = useMemo(
    () =>
      exercise?.kind === 'STRENGTH'
        ? strengthProgress(workouts, exercise.id, metric).map(
            ({ day, value }) => ({ value, time: middayOf(day) }),
          )
        : [],
    [workouts, exercise, metric],
  );
  const days = history.map(({ day }) => day).sort();
  const period = days.length
    ? { from: startOfDay(days[0]), to: startOfDay(days.at(-1)!) }
    : null;

  const metricTile = (
    which: ProgressMetric,
    label: string,
    value: number | undefined,
    day: string | undefined,
  ) => (
    <Tile
      label={label}
      value={value === undefined ? '–' : `${formatKg(Math.round(value))} kg`}
      note={day && `le ${shortDay(day)}`}
      isSelected={metric === which}
      onSelect={() => setMetric(which)}
    />
  );

  return (
    <BaseDialog dialogRef={dialogRef} title={exercise?.name ?? ''}>
      {exercise && (
        <div className={SHEET_BODY_CLASS}>
          <ExerciseNotes
            key={`${exercise.id}-${openCount}`}
            exerciseId={exercise.id}
            notes={exercise.notes}
          />
          {history.length === 0 ? (
            <p className="text-sm text-theme-600">
              Pas encore de séance avec cet exercice.
            </p>
          ) : (
            <>
              {exercise.kind === 'STRENGTH' ? (
                <SheetSection
                  title="Repères"
                  info={
                    <InfoBubble>
                      <p>
                        <strong>Record</strong> : la charge la plus lourde
                        soulevée.
                      </p>
                      <p>
                        <strong>Meilleure série</strong> : la série la plus
                        forte, en comptant charge et répétitions.
                      </p>
                      <p>
                        <strong>Volume</strong> : répétitions × charge,
                        additionnées sur une séance. Ici la meilleure séance.
                      </p>
                      <p className="text-theme-600">
                        Toucher Record ou Volume pour voir sa courbe.
                      </p>
                    </InfoBubble>
                  }
                >
                  <div className="grid grid-cols-2 gap-3">
                    <Tile label="Séances" value={String(history.length)} />
                    <Tile
                      label="Meilleure série"
                      value={
                        record
                          ? `${record.bestSet.reps}×${formatKg(record.bestSet.weightKg)} kg`
                          : '–'
                      }
                      note={
                        record ? `le ${shortDay(record.bestSetDay)}` : undefined
                      }
                    />
                    {metricTile('max', 'Record', record?.weightKg, record?.day)}
                    {metricTile(
                      'volume',
                      'Volume',
                      record?.volumeKg,
                      record?.volumeDay,
                    )}
                  </div>
                </SheetSection>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <Tile label="Séances" value={String(history.length)} />
                  <Tile
                    label="Temps total"
                    value={minutes > 0 ? formatMinutes(minutes) : '–'}
                  />
                  {exercise.kind === 'TREADMILL' && (
                    <>
                      <Tile
                        label="Distance"
                        value={`${formatKg(distance)} km`}
                      />
                      <Tile label="Dénivelé" value={`${Math.round(climb)} m`} />
                    </>
                  )}
                </div>
              )}

              {points.length > 1 && period && (
                <TimeLineChart
                  points={points}
                  name={METRIC_NAMES[metric]}
                  unit="kg"
                  period={period}
                />
              )}

              <SheetSection title="Dernières séances">
                <ul className="divide-y divide-theme-100">
                  {history.slice(0, RECENT).map(({ day, workoutId, item }) => (
                    <li
                      key={`${workoutId}-${item.id}`}
                      className="flex items-baseline justify-between gap-3 py-2 text-sm"
                    >
                      <span className="shrink-0 text-theme-600">
                        {shortDay(day)}
                      </span>
                      <span className="min-w-0 truncate text-right font-medium text-theme-800 tabular-nums">
                        {describeValues(item)}
                      </span>
                    </li>
                  ))}
                </ul>
              </SheetSection>
            </>
          )}

          <button
            type="button"
            onClick={() => onEdit(exercise)}
            className={SECONDARY_BUTTON_CLASS}
          >
            <Pencil className="h-4 w-4" />
            Modifier l&apos;exercice
          </button>
        </div>
      )}
    </BaseDialog>
  );
}
