import {
  compositionAlert,
  compositionChange,
  effectiveTargetWeight,
  fatFreeMassOf,
  latestComposition,
  type CompositionEntry,
} from '../../data/composition';
import {
  measureHoldsGoalStart,
  weightTrend,
  type MeasuredExpenditure,
} from '../../data/energy';
import {
  aimedWeeklyKg,
  goalPaceOf,
  KCAL_PER_KG_LOST,
  proteinRule,
  suggestGoalType,
  type GoalType,
} from '../../data/goals';
import type { Workout, WorkoutItem } from '../../data/types/fitness';
import type { Profile } from '../../data/types/profile';
import type { DashboardDay } from '../../data/types/stats';
import { DAY_MS, endOfDay, startOfDay, toDateKey } from '../../utils/dateKey';
import { formatKg, formatMinutes } from '../../utils/format';
import { describeCardioSet } from '../fitness/format';
import {
  strengthExercisesOf,
  strengthProgress,
  summarizeWorkouts,
} from '../fitness/progress';
import { calculateBMR, calculateTDEE, getAge } from '../profile/bmr';
import { GOAL_TYPE_OPTIONS } from '../profile/goalTypes';
import { ACTIVITY_OPTIONS, GENDER_OPTIONS } from '../profile/profileOptions';
import { groupDays } from './buildDataGraph';
import { weekSplitOf } from './periodSummary';

/** Up to this many days the detail is day by day, then week by week. */
const DAILY_DETAIL_MAX_DAYS = 31;
/** The weight trend needs a few weigh-ins spread over a week at least. */
const MIN_TREND_WEIGH_INS = 3;
const MIN_TREND_SPAN_DAYS = 7;

const MEASURES = [
  { key: 'weight', label: 'Poids', unit: 'kg' },
  { key: 'bodyFat', label: 'Masse grasse', unit: '%' },
  { key: 'muscleMass', label: 'Masse musculaire', unit: 'kg' },
  { key: 'fatFreeMass', label: 'Masse maigre', unit: 'kg' },
  { key: 'bodyWater', label: 'Eau corporelle', unit: '%' },
] as const;

const NONE = '–';

export interface AiContextInput {
  /** The period, as YYYY-MM-DD, both days included. */
  from: string;
  to: string;
  /** The days of the period that have something, as the dashboard gives them. */
  days: DashboardDay[];
  profile: Profile;
  measured: MeasuredExpenditure | null;
  /**
   * Every weigh-in: the latest gives the weight and the body composition
   * even without one in the period.
   */
  weighIns: readonly CompositionEntry[];
  /** When the current goal began (ISO), or null. */
  goalStart?: string | null;
  /** The training sessions; those of the period are summed up. */
  workouts: readonly Workout[];
  today?: Date;
}

const labelOf = (options: { value: string; label: string }[], value: string) =>
  options.find((option) => option.value === value)?.label;

const signed = (value: number) =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatKg(Math.abs(value))}`;

const longDate = (day: string) =>
  startOfDay(day).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

const shortDate = (day: string) =>
  startOfDay(day).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
  });

/** "sam. 12/10": the weekday shows the weekend habits. */
const weekdayDate = (day: string) =>
  startOfDay(day).toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  });

/** Every day from `from` to `to`, both included. */
function calendarDays(from: string, to: string) {
  const days: string[] = [];
  const last = startOfDay(to);
  for (
    let date = startOfDay(from);
    date <= last;
    date = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
  ) {
    days.push(toDateKey(date));
  }
  return days;
}

const average = (values: number[]) =>
  values.length === 0
    ? null
    : values.reduce((sum, value) => sum + value, 0) / values.length;

const cell = (value: number | null, format = (n: number) => String(n)) =>
  value === null ? NONE : format(Math.round(value * 10) / 10);

/** What the weigh-ins tell of the body and of the goal, for the profile. */
interface BodyNow {
  latestWeighIn: CompositionEntry | undefined;
  measuredEntry: CompositionEntry | null;
  fatFreeMass: number | null;
  goalType: GoalType;
  /** When the current goal began, else the first weigh-in. */
  goalBegan: Date | null;
  alert: ReturnType<typeof compositionAlert>;
}

const ALERT_TEXT = {
  FAT_GAIN:
    'le gras monte plus vite que la masse maigre pendant la prise de muscle',
  LEAN_LOSS: 'la masse maigre baisse vite pendant la perte de poids',
} as const;

function profileLines(profile: Profile, body: BodyNow) {
  const { latestWeighIn, measuredEntry, fatFreeMass } = body;
  const person = [
    profile.gender && labelOf(GENDER_OPTIONS, profile.gender),
    profile.birthDate && `${getAge(profile.birthDate)} ans`,
    profile.height && `${profile.height} cm`,
  ].filter(Boolean);
  const activity =
    profile.activityLevel && labelOf(ACTIVITY_OPTIONS, profile.activityLevel);
  const target = effectiveTargetWeight(profile, fatFreeMass);
  const pace = goalPaceOf(body.goalType, profile.goalPace);
  const goal = [
    profile.goalType && labelOf(GOAL_TYPE_OPTIONS, profile.goalType),
    profile.targetBodyFat !== null && fatFreeMass !== null && target !== null
      ? `masse grasse cible ${profile.targetBodyFat} %, soit environ ${formatKg(target)} kg en gardant ma masse maigre`
      : profile.targetWeight &&
        `poids cible ${formatKg(profile.targetWeight)} kg`,
    profile.goalType &&
      latestWeighIn &&
      body.goalType !== 'MAINTAIN' &&
      `rythme visé ${pace.toLocaleString('fr-FR')} % du poids par semaine, soit environ ${signed(aimedWeeklyKg(body.goalType, pace, latestWeighIn.weight))} kg par semaine`,
  ].filter(Boolean);
  const composition =
    measuredEntry && fatFreeMass !== null
      ? `- Composition à la dernière mesure, le ${longDate(toDateKey(new Date(measuredEntry.loggedAt)))} : ${formatKg(measuredEntry.weight - fatFreeMass)} kg de gras (${formatKg(((measuredEntry.weight - fatFreeMass) / measuredEntry.weight) * 100)} %), ${formatKg(fatFreeMass)} kg de masse maigre`
      : null;

  const lines = [
    person.length > 0 && `- ${person.join(', ')}`,
    latestWeighIn &&
      `- Dernière pesée : ${formatKg(latestWeighIn.weight)} kg, le ${longDate(toDateKey(new Date(latestWeighIn.loggedAt)))}`,
    composition,
    activity && `- Activité : ${activity}`,
    goal.length > 0 && `- Objectif : ${goal.join(', ')}`,
    body.alert &&
      `- Alerte de l'app sur les dernières semaines : ${ALERT_TEXT[body.alert]}`,
  ].filter((line): line is string => Boolean(line));
  return lines.length > 0 ? lines : ['- Non renseigné'];
}

/** The calorie and protein goals in force over a run of days, both included. */
interface GoalRun {
  from: string;
  to: string;
  kcal: number | null;
  protein: number | null;
}

const dayBefore = (day: string) => {
  const date = startOfDay(day);
  return toDateKey(
    new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1),
  );
};

/**
 * The goals in force from the first day with data to `to`, one run per goal:
 * a run ends the day before the next one starts.
 */
function goalRuns(days: DashboardDay[], to: string): GoalRun[] {
  const runs: GoalRun[] = [];
  for (const entry of days) {
    const last = runs.at(-1);
    if (
      last &&
      last.kcal === entry.goalKcal &&
      last.protein === entry.goalProtein
    ) {
      continue;
    }
    if (last) last.to = dayBefore(entry.day);
    runs.push({
      from: entry.day,
      to,
      kcal: entry.goalKcal,
      protein: entry.goalProtein,
    });
  }
  return runs;
}

const goalOn = (runs: GoalRun[], day: string) =>
  runs.find((run) => run.from <= day && day <= run.to)?.kcal ?? null;

const describeGoal = ({ kcal, protein }: GoalRun) =>
  kcal === null
    ? 'aucun objectif'
    : [`${kcal} kcal`, protein !== null && `${protein} g de protéines`]
        .filter(Boolean)
        .join(', ');

/**
 * Each change of goal, so a day is judged on the goal of that day: the
 * first run may have begun before the first day given, so it has no start.
 */
function goalHistoryLines(runs: GoalRun[], scope: string) {
  if (runs.length < 2) return [];
  return [
    `- Changements d'objectif ${scope} :`,
    ...runs.map((run, index) => {
      const when =
        index === 0
          ? `Jusqu'au ${longDate(run.to)}`
          : index === runs.length - 1
            ? `Depuis le ${longDate(run.from)}`
            : `Du ${longDate(run.from)} au ${longDate(run.to)}`;
      return `  - ${when} : ${describeGoal(run)}`;
    }),
  ];
}

function goalsLines(
  profile: Profile,
  body: BodyNow,
  runs: GoalRun[],
  scope: string,
) {
  const goals = [
    profile.dailyCalorieGoal !== null && `${profile.dailyCalorieGoal} kcal`,
    profile.dailyProteinGoal !== null &&
      `${profile.dailyProteinGoal} g de protéines`,
    profile.dailyCarbsGoal !== null &&
      `${profile.dailyCarbsGoal} g de glucides`,
    profile.dailyFatGoal !== null && `${profile.dailyFatGoal} g de lipides`,
  ].filter(Boolean);
  const protein = proteinRule(body.goalType, body.fatFreeMass);
  return [
    goals.length > 0
      ? `- Actuels : ${goals.join(', ')}`
      : '- Aucun objectif fixé',
    ...goalHistoryLines(runs, scope),
    `- L'app recommande ${formatKg(protein.perKg)} g de protéines par kg ${
      protein.onLeanMass ? 'de masse maigre' : 'de poids'
    } pour cet objectif`,
  ];
}

/** How the fat and the fat-free mass moved over the period, on their trend. */
function compositionLine(
  from: string,
  to: string,
  weighIns: readonly CompositionEntry[],
) {
  const change = compositionChange(weighIns, {
    from: startOfDay(from),
    to: endOfDay(to),
  });
  return change
    ? `- Gras et masse maigre sur la période, en tendance sur ${change.weighIns} pesées : gras ${signed(change.fatKg)} kg, masse maigre ${signed(change.leanKg)} kg`
    : null;
}

/** How the app measures the expenditure, for the AI to check it. */
const EXPENDITURE_METHOD = `- Méthode de l'app : moyenne des calories loggées, moins la tendance du poids (régression sur les pesées) × ${KCAL_PER_KG_LOST} kcal par kg, sur les 4 dernières semaines`;

/**
 * The measured expenditure and how it is measured; before there is enough
 * data, the estimate the goals start from. A measure that holds the first
 * two weeks of the goal is flagged: water and glycogen skew it.
 */
function expenditureLines(
  measured: MeasuredExpenditure | null,
  profile: Profile,
  body: BodyNow,
  today: Date,
) {
  if (measured) {
    const lines = [
      `- ${measured.kcal} kcal par jour, mesurée sur les 4 dernières semaines d'après mon journal et mes pesées (${measured.loggedDays} jours loggés, ${measured.weighIns} pesées)`,
      EXPENDITURE_METHOD,
    ];
    if (
      body.goalBegan &&
      body.goalType !== 'MAINTAIN' &&
      measureHoldsGoalStart(body.goalBegan, today)
    ) {
      lines.push(
        `- Attention : la mesure couvre les 2 premières semaines de mon objectif (début le ${longDate(toDateKey(body.goalBegan))}), où l'eau et le glycogène ${
          body.goalType === 'GAIN_MUSCLE'
            ? 'repris la font paraître plus basse'
            : 'perdus la font paraître plus haute'
        } qu'elle n'est`,
      );
    }
    return lines;
  }

  const { latestWeighIn, fatFreeMass } = body;
  const { height, birthDate, gender, activityLevel } = profile;
  const estimate =
    latestWeighIn && height && birthDate && gender && activityLevel
      ? calculateTDEE(
          calculateBMR(
            latestWeighIn.weight,
            height,
            birthDate,
            gender,
            fatFreeMass,
          ),
          activityLevel,
        )
      : null;
  return [
    '- Pas encore mesurable : il faut au moins 14 jours de journal et 6 pesées étalées sur 2 semaines, dans les 4 dernières semaines',
    EXPENDITURE_METHOD,
    ...(estimate === null
      ? []
      : [
          `- En attendant, l'app l'estime à ${estimate} kcal par jour : métabolisme de base (${
            fatFreeMass === null
              ? 'Mifflin-St Jeor'
              : 'Katch-McArdle, depuis ma masse maigre'
          }) × mon niveau d'activité`,
        ]),
  ];
}

/** Kg per week over the weigh-ins of the period, or null with too few. */
function weeklyTrend(from: string, days: DashboardDay[]) {
  const start = startOfDay(from).getTime();
  const weighIns = days.flatMap(({ day, weight }) =>
    weight === null
      ? []
      : [
          {
            day: Math.round((startOfDay(day).getTime() - start) / DAY_MS),
            weight,
          },
        ],
  );
  if (weighIns.length < MIN_TREND_WEIGH_INS) return null;
  const span = weighIns.at(-1)!.day - weighIns[0].day;
  return span < MIN_TREND_SPAN_DAYS ? null : weightTrend(weighIns) * 7;
}

function measureLines(from: string, days: DashboardDay[]) {
  const lines: string[] = [];
  for (const { key, label, unit } of MEASURES) {
    const values = days.flatMap((day) => day[key] ?? []);
    if (values.length === 0) continue;
    const first = values[0];
    const last = values.at(-1)!;
    if (values.length === 1) {
      lines.push(`- ${label} : ${formatKg(first)} ${unit} (une seule mesure)`);
      continue;
    }
    const trend = key === 'weight' ? weeklyTrend(from, days) : null;
    lines.push(
      `- ${label} : ${formatKg(first)} → ${formatKg(last)} ${unit} (${signed(last - first)} ${unit})${
        trend === null ? '' : `, tendance ${signed(trend)} kg par semaine`
      }`,
    );
  }
  return lines;
}

/** A weekday against a weekend day, when there are enough of both. */
function weekSplitLines(eaten: DashboardDay[]) {
  const split = weekSplitOf(eaten);
  return split === null
    ? []
    : [
        `- Moyenne d'un jour de semaine (lundi à vendredi) : ${split.week} kcal ; d'un jour de week-end (samedi et dimanche) : ${split.weekend} kcal`,
      ];
}

const MACRO_HEADERS = 'kcal | Protéines (g) | Glucides (g) | Lipides (g)';

/**
 * How to read the export: the AI checks the measured expenditure rather than
 * swapping it for a formula, and a day without meals is missing, not empty.
 */
const READING_RULES = [
  '## Comment lire ces données',
  "- La dépense mesurée par l'app vient de mon journal et de mes pesées (méthode plus bas). Ne la remplace pas par une formule générique, mais vérifie sa cohérence avec mes apports et l'évolution de mon poids, et dis-moi si elle te paraît fausse et pourquoi.",
  "- Un jour sans repas loggé n'est pas un jour à 0 kcal : il manque au journal.",
];

function dailyTable(
  calendar: string[],
  byDay: Map<string, DashboardDay>,
  runs: GoalRun[],
  todayKey: string,
) {
  const rows = calendar.map((day) => {
    const entry = byDay.get(day);
    const label = `${weekdayDate(day)}${day === todayKey ? ' (en cours)' : ''}`;
    return `| ${label} | ${cell(goalOn(runs, day))} | ${cell(entry?.totalKcal ?? null)} | ${cell(entry?.totalProtein ?? null)} | ${cell(entry?.totalCarbs ?? null)} | ${cell(entry?.totalFat ?? null)} | ${cell(entry?.weight ?? null, formatKg)} |`;
  });
  return [
    `| Jour | Objectif kcal | ${MACRO_HEADERS} | Poids (kg) |`,
    '|---|---|---|---|---|---|---|',
    ...rows,
  ];
}

/** "2000" for one goal over the week, "2000 → 1800" when it changed. */
function weekGoal(week: string[], runs: GoalRun[]) {
  const goals: number[] = [];
  for (const day of week) {
    const goal = goalOn(runs, day);
    if (goal !== null && goal !== goals.at(-1)) goals.push(goal);
  }
  return goals.length === 0 ? NONE : goals.join(' → ');
}

/** With the workouts given, a column counts the sessions of each week. */
function weeklyTable(
  calendar: string[],
  byDay: Map<string, DashboardDay>,
  runs: GoalRun[],
  todayKey: string,
  workouts?: readonly Workout[],
) {
  const rows: string[] = [];
  for (const week of groupDays(calendar[0], calendar.at(-1)!, 'week')) {
    const entries = week.flatMap((day) => byDay.get(day) ?? []);
    const eaten = entries.filter(
      (entry) => entry.totalKcal !== null && entry.day !== todayKey,
    );
    const countable = week.filter((day) => day !== todayKey).length;
    const mean = (
      key: 'totalKcal' | 'totalProtein' | 'totalCarbs' | 'totalFat',
    ) =>
      cell(average(eaten.map((entry) => entry[key]!)), (n) =>
        String(Math.round(n)),
      );
    const weight = average(entries.flatMap((entry) => entry.weight ?? []));
    const sessions = workouts
      ? ` ${workouts.filter(({ performedOn }) => performedOn >= week[0] && performedOn <= week.at(-1)!).length} |`
      : '';
    rows.push(
      `| ${shortDate(week[0])} → ${shortDate(week.at(-1)!)} | ${eaten.length}/${countable} | ${weekGoal(week, runs)} | ${mean('totalKcal')} | ${mean('totalProtein')} | ${mean('totalCarbs')} | ${mean('totalFat')} | ${cell(weight, formatKg)} |${sessions}`,
    );
  }
  return [
    `| Semaine | Jours loggés | Objectif kcal | ${MACRO_HEADERS} | Poids moyen (kg) |${workouts ? ' Séances |' : ''}`,
    `|---|---|---|---|---|---|---|---|${workouts ? '---|' : ''}`,
    ...rows,
  ];
}

/** A table cell must not hold the column separator. */
const inCell = (text: string) => text.replaceAll('|', '/');

/**
 * "Presse à cuisses : 8×100, 10×90 kg", "Tapis de course : 10 min à
 * 3,5 km/h, 8 %, puis 35 min à 4 km/h, 10 %" or "Rameur : 10 min".
 */
function describeItem(item: WorkoutItem) {
  if (item.kind === 'STRENGTH') {
    const sets = item.sets
      .map((set) => `${set.reps}×${formatKg(set.weightKg)}`)
      .join(', ');
    return `${item.exerciseName} : ${sets} kg`;
  }
  return `${item.exerciseName} : ${item.cardioSets.map(describeCardioSet).join(', puis ')}`;
}

/** The sessions from `first` to `last`, both included, the oldest first. */
const workoutsBetween = (
  workouts: readonly Workout[],
  first: string,
  last: string,
) =>
  workouts
    .filter(({ performedOn }) => performedOn >= first && performedOn <= last)
    .sort((a, b) => a.performedOn.localeCompare(b.performedOn));

/** One row per session, with each exercise and its sets. */
function sessionTable(workouts: Workout[]) {
  return [
    '| Jour | Exercices |',
    '|---|---|',
    ...workouts.map(
      (workout) =>
        `| ${weekdayDate(workout.performedOn)} | ${inCell(workout.items.map(describeItem).join(' ; '))} |`,
    ),
  ];
}

/**
 * How the training is detailed after its totals: a row per session, the
 * sessions per week with the heaviest load of each exercise, or that load
 * alone when another table already counts the sessions.
 */
type SportDetail = 'sessions' | 'weeks' | 'progress';

/**
 * The training of the period: how many sessions, the volume lifted and the
 * cardio, then its detail. Their calories are not given: a measured
 * expenditure already holds the training, the AI is told so.
 */
function sportLines(
  calendar: string[],
  allWorkouts: readonly Workout[],
  measured: MeasuredExpenditure | null,
  detail: SportDetail,
  isWholeHistory = false,
) {
  const workouts = workoutsBetween(allWorkouts, calendar[0], calendar.at(-1)!);
  if (workouts.length === 0) {
    return [
      `- Aucune séance ${isWholeHistory ? 'depuis le début' : 'sur la période'}`,
    ];
  }

  const totals = summarizeWorkouts(workouts);
  const lines = [`- Séances : ${workouts.length}`];
  if (totals.volumeKg > 0) {
    lines.push(
      `- Volume soulevé (répétitions × charge) : ${formatKg(totals.volumeKg / 1000)} t`,
    );
  }
  if (totals.cardioMinutes > 0) {
    lines.push(`- Cardio : ${formatMinutes(totals.cardioMinutes)}`);
  }
  if (totals.distanceKm > 0) {
    lines.push(
      `- Tapis : ${formatKg(totals.distanceKm)} km, ${Math.round(totals.climbMeters)} m de dénivelé positif`,
    );
  }
  if (measured) {
    lines.push(
      '- Ma dépense mesurée plus haut inclut déjà ces séances : ne leur ajoute pas de calories',
    );
  }

  if (detail === 'sessions') {
    lines.push('', ...sessionTable(workouts));
    return lines;
  }

  const progress = strengthExercisesOf(workouts).flatMap(({ id, name }) => {
    const points = strengthProgress(workouts, id);
    return points.length < 2
      ? []
      : [
          `  - ${name} : ${formatKg(points[0].value)} → ${formatKg(points.at(-1)!.value)} kg`,
        ];
  });
  if (progress.length > 0) {
    lines.push(
      `- Charge max, de la première à la dernière séance${isWholeHistory ? '' : ' de la période'} :`,
      ...progress,
    );
  }
  if (detail === 'progress') return lines;

  lines.push('', '| Semaine | Séances |', '|---|---|');
  for (const week of groupDays(calendar[0], calendar.at(-1)!, 'week')) {
    const inWeek = workoutsBetween(workouts, week[0], week.at(-1)!);
    lines.push(
      `| ${shortDate(week[0])} → ${shortDate(week.at(-1)!)} | ${inWeek.length} |`,
    );
  }
  return lines;
}

/** What the weigh-ins and the profile tell of the body and of the goal. */
function bodyNowOf({
  profile,
  weighIns: allWeighIns,
  goalStart = null,
  today = new Date(),
}: AiContextInput): BodyNow {
  const latestWeighIn = [...allWeighIns].sort((a, b) =>
    b.loggedAt.localeCompare(a.loggedAt),
  )[0];
  const measuredEntry = latestComposition(allWeighIns);
  const fatFreeMass = measuredEntry ? fatFreeMassOf(measuredEntry) : null;
  const goalType =
    (profile.goalType as GoalType | null) ??
    (latestWeighIn
      ? suggestGoalType(
          latestWeighIn.weight,
          effectiveTargetWeight(profile, fatFreeMass),
        )
      : 'MAINTAIN');
  return {
    latestWeighIn,
    measuredEntry,
    fatFreeMass,
    goalType,
    goalBegan: goalStart
      ? new Date(goalStart)
      : allWeighIns.length > 0
        ? new Date(
            allWeighIns.reduce((first, entry) =>
              entry.loggedAt < first.loggedAt ? entry : first,
            ).loggedAt,
          )
        : null,
    alert: compositionAlert(
      allWeighIns,
      {
        goalType,
        goalStart: goalStart ? new Date(goalStart) : null,
        warnLeanLoss: profile.leanLossAlert,
      },
      today,
    ),
  };
}

/**
 * The logged days and their averages from `from` to `to` (today left out:
 * the day is not over), a weekday against a weekend day, and the measures.
 */
function periodLines(
  { from, to, days, weighIns }: AiContextInput,
  body: BodyNow,
  todayKey: string,
) {
  const calendar = calendarDays(from, to);
  const hasToday = calendar.includes(todayKey);
  const eaten = days.filter(
    (day) => day.totalKcal !== null && day.day !== todayKey,
  );
  const countable = calendar.length - (hasToday ? 1 : 0);
  const mean = (
    key: 'totalKcal' | 'totalProtein' | 'totalCarbs' | 'totalFat',
  ) => Math.round(average(eaten.map((day) => day[key]!)) ?? 0);

  const lines = [
    `- Jours avec repas loggés : ${eaten.length} sur ${countable}${
      hasToday ? " (aujourd'hui n'est pas compté, la journée est en cours)" : ''
    }`,
    eaten.length > 0
      ? `- Moyenne par jour loggé : ${mean('totalKcal')} kcal, ${mean('totalProtein')} g de protéines, ${mean('totalCarbs')} g de glucides, ${mean('totalFat')} g de lipides`
      : '- Aucun repas loggé sur la période',
    ...weekSplitLines(eaten),
    `- Pesées : ${days.filter((day) => day.weight !== null).length}`,
    ...measureLines(from, days),
  ];
  const composition = compositionLine(from, to, weighIns);
  if (composition) lines.push(composition);
  if (
    body.measuredEntry ||
    days.some((day) => MEASURES.slice(1).some(({ key }) => day[key] !== null))
  ) {
    lines.push(
      '- La composition corporelle vient de ma balance (impédancemétrie) : approximative, à lire en tendance',
    );
  }
  return lines;
}

/** The days of the review shown one by one: the last two weeks. */
const REVIEW_DAILY_DAYS = 14;

const REVIEW_REQUEST = [
  '## Le bilan à faire',
  '1. Verdict en deux phrases : suis-je sur la trajectoire de mon objectif ?',
  '2. Semaine écoulée face à la précédente : apport moyen, protéines, régularité du journal, écart semaine / week-end.',
  '3. Bilan énergétique : la dépense mesurée est-elle cohérente avec mes apports et mon poids ? Puis déficit ou surplus réel, et si la tendance du poids correspond au rythme visé.',
  "4. Progression depuis le début : poids, composition, charges, et l'effet de chaque changement d'objectif.",
  '5. Entraînement : régularité, progression, stagnations.',
  "6. Trois actions concrètes et chiffrées au plus pour la semaine qui vient. Si l'objectif calorique doit changer, donne le nouveau chiffre et pourquoi.",
  '',
  'Sois direct et chiffré, sans encouragements ni avertissements médicaux génériques. Si une donnée manque pour conclure, dis-le au lieu de deviner.',
];

/**
 * A summary of a period to paste into an AI chat: how to read it, the
 * profile (age, never the birth date) with the latest weigh-in and body
 * composition, the goal and its alert, the goals set and their changes over
 * the period with the protein the app advises, the measured expenditure, the
 * period's averages (a weekday against a weekend day too) and measures, its
 * training sessions, then the detail with the goal of each day, day by day
 * up to 31 days and by week, Monday to Sunday, beyond. Today's meals are left
 * out of the averages: the day is not over. It ends on "Ma question :" for
 * the question to be typed after it.
 */
export function buildAiContext(input: AiContextInput) {
  const { from, to, days, profile, measured, workouts } = input;
  const today = input.today ?? new Date();
  const body = bodyNowOf(input);
  const todayKey = toDateKey(today);
  const calendar = calendarDays(from, to);
  const byDay = new Map(days.map((day) => [day.day, day]));
  const runs = goalRuns(days, to);
  const isDaily = calendar.length <= DAILY_DETAIL_MAX_DAYS;

  return [
    'Voici mes données de suivi nutritionnel, tirées de mon app. Analyse-les et réponds à ma question à la fin.',
    '',
    ...READING_RULES,
    '',
    '## Profil',
    ...profileLines(profile, body),
    '',
    '## Objectifs que je me suis fixés (par jour)',
    ...goalsLines(profile, body, runs, 'sur la période'),
    '',
    "## Dépense mesurée par l'app",
    ...expenditureLines(measured, profile, body, today),
    '',
    `## Période du ${longDate(from)} au ${longDate(to)} (${calendar.length} jours)`,
    ...periodLines(input, body, todayKey),
    '',
    '## Sport sur la période',
    ...sportLines(calendar, workouts, measured, isDaily ? 'sessions' : 'weeks'),
    '',
    isDaily
      ? '## Détail par jour'
      : '## Détail par semaine (moyennes des jours loggés)',
    ...(isDaily
      ? dailyTable(calendar, byDay, runs, todayKey)
      : weeklyTable(calendar, byDay, runs, todayKey)),
    '',
    'Ma question : ',
  ].join('\n');
}

/**
 * The weekly review to paste into a new AI chat, from `from` (the first day
 * with data) to `to` (today): the coach's role and how to read the data, the
 * profile, the goals and every change of them, the measured expenditure,
 * everything since the start (averages, measures, the training and its
 * loads), a row per week with its goal and sessions, the last two weeks day
 * by day with their sessions, then the review to make. It ends on an
 * optional question.
 */
export function buildAiReview(input: AiContextInput) {
  const { from, to, days, profile, measured, workouts } = input;
  const today = input.today ?? new Date();
  const body = bodyNowOf(input);
  const todayKey = toDateKey(today);
  const calendar = calendarDays(from, to);
  const byDay = new Map(days.map((day) => [day.day, day]));
  const runs = goalRuns(days, to);
  const recent = calendar.slice(-REVIEW_DAILY_DAYS);
  const recentWorkouts = workoutsBetween(workouts, recent[0], to);

  return [
    "Tu es mon coach nutrition et entraînement. Voici l'export complet de mon app de suivi, depuis le premier jour, que je te donne chaque semaine après ma pesée. Fais le bilan de la semaine écoulée et suis ma progression sur tout l'historique.",
    '',
    ...READING_RULES,
    '',
    '## Profil',
    ...profileLines(profile, body),
    '',
    '## Objectifs (par jour)',
    ...goalsLines(profile, body, runs, 'depuis le début'),
    '',
    "## Dépense mesurée par l'app",
    ...expenditureLines(measured, profile, body, today),
    '',
    `## Depuis le début (${longDate(from)} → ${longDate(to)}, ${calendar.length} jours)`,
    ...periodLines(input, body, todayKey),
    '',
    '## Historique par semaine (moyennes des jours loggés)',
    ...weeklyTable(calendar, byDay, runs, todayKey, workouts),
    '',
    '## Entraînement depuis le début',
    ...sportLines(calendar, workouts, measured, 'progress', true),
    '',
    `## Détail des ${recent.length} derniers jours`,
    ...dailyTable(recent, byDay, runs, todayKey),
    '',
    `## Séances des ${recent.length} derniers jours`,
    ...(recentWorkouts.length === 0
      ? ['- Aucune séance']
      : sessionTable(recentWorkouts)),
    '',
    ...REVIEW_REQUEST,
    '',
    'Question en plus (facultatif) : ',
  ].join('\n');
}
