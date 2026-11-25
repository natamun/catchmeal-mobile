import { endOfDay, startOfDay } from 'date-fns';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';

import { DAY_MS } from '../../utils/dateKey';
import { formatKg, formatWeekday } from '../../utils/format';
import type { DateRange } from '../ui/CalendarButton';
import {
  AXIS_LINE,
  AXIS_WIDTH,
  CHART_HEIGHT,
  GRID_STROKE,
  MIN_TICK_GAP,
  SERIES_COLORS,
  X_TICK,
  Y_TICK,
} from './chartStyle';
import { ChartTooltip } from './ChartTooltip';
import { measureScale } from './measureScale';
import { useChartTooltip } from './useChartTooltip';

const MAX_DOTS = 31;
const [LINE_COLOR, , TREND_COLOR] = SERIES_COLORS;

/** One point of the line: a value at a moment (ms). */
interface TimePoint {
  value: number;
  time: number;
}

/** The value of the straight trend line at a moment, from its two ends. */
function trendAt([start, end]: TimePoint[], time: number) {
  if (end.time === start.time) return start.value;
  const share = (time - start.time) / (end.time - start.time);
  return start.value + share * (end.value - start.value);
}

/** Date on the axis, as DD/MM. */
function formatTick(time: number) {
  return new Date(time).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
  });
}

interface Props {
  points: TimePoint[];
  /** What the line shows, for its tooltip. */
  name: string;
  unit: string;
  period: DateRange;
  /** The two ends of a trend line, drawn dashed under the values. */
  trend?: TimePoint[];
}

/**
 * One value over the period as a line, zoomed on its values, with its trend
 * dashed when given. Dots are hidden beyond 31 points. Needs at least one
 * point.
 */
export function TimeLineChart({ points, name, unit, period, trend }: Props) {
  const tooltipArea = useChartTooltip();
  // One data set for both lines: a line with data of its own throws off which
  // point a touch picks, so the trend is read at each point's moment instead.
  const data = points.map((point) => ({
    ...point,
    trend: trend ? trendAt(trend, point.time) : null,
  }));
  const scale = measureScale(
    [...points, ...(trend ?? [])].map(({ value }) => value),
  );
  const timeDomain =
    points.length === 1
      ? [points[0].time - DAY_MS, points[0].time + DAY_MS]
      : [startOfDay(period.from).getTime(), endOfDay(period.to).getTime()];

  return (
    <div ref={tooltipArea}>
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <LineChart
          data={data}
          margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
        >
          <CartesianGrid stroke={GRID_STROKE} vertical={false} />
          <XAxis
            stroke={AXIS_LINE}
            dataKey="time"
            type="number"
            scale="time"
            domain={timeDomain}
            // On a time axis, a touch snaps to the graduations: one per point
            // lets it reach every point. Overlapping labels are skipped.
            ticks={points.map(({ time }) => time)}
            interval="preserveStartEnd"
            tickFormatter={formatTick}
            tick={X_TICK}
            minTickGap={MIN_TICK_GAP}
          />
          <YAxis
            stroke={AXIS_LINE}
            width={AXIS_WIDTH}
            interval={0}
            ticks={scale.ticks}
            domain={[scale.bottom, scale.top]}
            tick={Y_TICK}
            tickFormatter={formatKg}
          />
          <Tooltip
            cursor={false}
            content={(props: TooltipContentProps) => (
              <ChartTooltip
                {...props}
                label={formatWeekday(new Date(Number(props.label)))}
              />
            )}
          />
          {trend && (
            <Line
              type="linear"
              dataKey="trend"
              stroke={TREND_COLOR}
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={false}
              activeDot={false}
              tooltipType="none"
              isAnimationActive={false}
            />
          )}
          <Line
            type="linear"
            dataKey="value"
            name={name}
            unit={unit}
            stroke={LINE_COLOR}
            strokeWidth={2}
            dot={
              points.length <= MAX_DOTS
                ? { r: 3.5, fill: LINE_COLOR, strokeWidth: 0 }
                : false
            }
            activeDot={{ r: 5 }}
            // Another period moves the points sideways: they are redrawn at
            // once rather than flying across.
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
