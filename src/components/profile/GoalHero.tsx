import { formatKg, formatShortDate } from '../../utils/format';
import { formatMeasure } from './measures';

interface Props {
  start: number;
  current: number;
  target: number;
  reachDate: Date | null;
  /** Body fat in % at the start and now, null when the scale did not tell. */
  startFat: number | null;
  currentFat: number | null;
  /** The target body fat, such as "19 %", or null. */
  targetFatText: string | null;
}

interface Column {
  label: string;
  weight: number;
  fat: string | null;
  isCurrent: boolean;
}

const fat = (percent: number | null) =>
  percent === null ? null : `${formatKg(percent)} %`;

/**
 * The three weights, the start on the left, the current one large on a
 * light tint in the middle, the target on the right.
 */
function TintedCurrent({
  columns,
  hasFats,
}: {
  columns: Column[];
  hasFats: boolean;
}) {
  return (
    <div className="grid grid-cols-3 items-stretch tabular-nums">
      {columns.map((column, index) => (
        <div
          key={column.label}
          className={`flex flex-col gap-0.5 rounded-xl py-2 ${
            column.isCurrent
              ? 'items-center bg-theme-100'
              : index === 0
                ? 'items-start'
                : 'items-end'
          }`}
        >
          <span className="text-xs text-theme-600">{column.label}</span>
          <span
            className={
              column.isCurrent
                ? 'text-2xl leading-8 font-bold text-theme-800'
                : 'text-base leading-8 font-semibold text-theme-700'
            }
          >
            {formatMeasure(column.weight, 'kg')}
          </span>
          {hasFats && (
            <span className="min-h-4 text-xs text-theme-600">{column.fat}</span>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * Where the weight stands on the way to the target: the start, the current
 * weight large and the target side by side, each with its body fat, the bar
 * of progress under them, then what is left on the left and when it should
 * be reached on the right.
 */
export function GoalHero({
  start,
  current,
  target,
  reachDate,
  startFat,
  currentFat,
  targetFatText,
}: Props) {
  const progress = Math.min(
    1,
    Math.max(0, (start - current) / (start - target)),
  );
  const columns: Column[] = [
    { label: 'Départ', weight: start, fat: fat(startFat), isCurrent: false },
    { label: 'Actuel', weight: current, fat: fat(currentFat), isCurrent: true },
    { label: 'Cible', weight: target, fat: targetFatText, isCurrent: false },
  ];
  const hasFats = columns.some((column) => column.fat !== null);

  return (
    <div className="flex flex-col gap-3">
      <TintedCurrent columns={columns} hasFats={hasFats} />
      <div className="relative mx-2 h-2 rounded-full bg-theme-100">
        <div
          className="h-full rounded-full bg-theme-500"
          style={{ width: `${progress * 100}%` }}
        />
        <div
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-theme-500"
          style={{ left: `${progress * 100}%` }}
        />
      </div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <p className="font-semibold text-theme-800">
          {formatMeasure(Math.abs(current - target), 'kg')}{' '}
          {current > target ? 'à perdre' : 'à prendre'}
        </p>
        {reachDate && (
          <p className="text-right text-theme-600">
            vers le {formatShortDate(reachDate)}
          </p>
        )}
      </div>
    </div>
  );
}
