import { describe, expect, it } from 'vitest';

import {
  aimedWeeklyKg,
  estimateReachDate,
  goalPaceOf,
  goalsOn,
  goalStartOf,
  goalStartWeighIn,
  recommendGoals,
  suggestGoalType,
  type GoalEntry,
  type GoalInput,
} from './goals';

const BASE: GoalInput = {
  weight: 80,
  fatFreeMass: null,
  bmr: 1700,
  expenditure: 2600,
  goalType: 'LOSE_FAT',
  pace: 0.5,
};

describe('recommendGoals', () => {
  it('keeps a deficit that matches the pace when losing fat', () => {
    // 0.5 % of 80 kg = 0.4 kg a week = 3080 kcal a week = 440 a day.
    const goals = recommendGoals(BASE);

    expect(goals.kcal).toBe(2160);
    expect(goals.weeklyChangeKg).toBeCloseTo(-0.4, 1);
    expect(goals.belowBmr).toBe(false);
  });

  it('gives more protein to lose fat than to lose weight', () => {
    expect(recommendGoals(BASE).protein).toBe(160);
    expect(recommendGoals({ ...BASE, goalType: 'LOSE_WEIGHT' }).protein).toBe(
      128,
    );
  });

  it('counts the protein on the fat-free mass when the scale tells it', () => {
    // 2.5 g per kg of 56 kg: as much as 2 g per kg of 70 kg at 20 % fat.
    expect(recommendGoals({ ...BASE, fatFreeMass: 56 }).protein).toBe(140);
    expect(
      recommendGoals({ ...BASE, fatFreeMass: 56, goalType: 'GAIN_MUSCLE' })
        .protein,
    ).toBe(123);
  });

  it('keeps the expenditure to maintain and adds a surplus to build', () => {
    expect(
      recommendGoals({ ...BASE, goalType: 'MAINTAIN', pace: 0 }).kcal,
    ).toBe(2600);
    // 0.25 % of 80 kg = 0.2 kg a week x 4800 / 7 = 137 kcal a day.
    const gain = recommendGoals({
      ...BASE,
      goalType: 'GAIN_MUSCLE',
      pace: 0.25,
    });
    expect(gain.kcal).toBe(2740);
    expect(gain.weeklyChangeKg).toBeCloseTo(0.2, 2);
  });

  it('follows the pace under the BMR, and says so', () => {
    // 1 % of 80 kg = 0.8 kg a week = 880 kcal a day under 2600.
    const goals = recommendGoals({
      ...BASE,
      goalType: 'LOSE_WEIGHT',
      pace: 1,
      bmr: 1800,
    });

    expect(goals.kcal).toBe(1720);
    expect(goals.belowBmr).toBe(true);
    expect(goals.weeklyChangeKg).toBeCloseTo(-0.8, 2);
  });

  it('keeps at least 0.8 g of fat per kg and puts the rest in carbs', () => {
    const goals = recommendGoals({ ...BASE, expenditure: 1800, bmr: 1500 });

    expect(goals.fat).toBe(64);
    expect(goals.carbs).toBe(
      Math.round((goals.kcal - goals.protein * 4 - goals.fat * 9) / 4),
    );
  });

  it('never gives negative carbs', () => {
    const goals = recommendGoals({
      ...BASE,
      weight: 150,
      bmr: 1200,
      expenditure: 1300,
    });

    expect(goals.carbs).toBe(0);
  });
});

describe('suggestGoalType', () => {
  it.each([
    [80, 72, 'LOSE_FAT'],
    [60, 66, 'GAIN_MUSCLE'],
    [80, 80.3, 'MAINTAIN'],
    [80, null, 'MAINTAIN'],
  ] as const)(
    '%s kg with a target of %s kg: %s',
    (weight, target, expected) => {
      expect(suggestGoalType(weight, target)).toBe(expected);
    },
  );
});

describe('estimateReachDate', () => {
  const FROM = new Date(2026, 10, 5);

  it('counts the weeks needed to reach the target', () => {
    expect(estimateReachDate(80, 78, -0.5, FROM)).toEqual(
      new Date(2026, 11, 3),
    );
  });

  it('gives no date when the change goes the other way or is zero', () => {
    expect(estimateReachDate(80, 78, 0.25, FROM)).toBeNull();
    expect(estimateReachDate(80, 78, 0, FROM)).toBeNull();
  });
});

describe('goalStartOf', () => {
  it('keeps the goal going while only the calories are adjusted', () => {
    expect(
      goalStartOf([
        { objective: 'lose', startDate: '2026-10-20' },
        { objective: 'gain', startDate: '2026-09-01' },
        { objective: 'lose', startDate: '2026-11-03' },
        { objective: 'lose', startDate: '2026-10-01' },
      ]),
    ).toBe('2026-10-01');
  });

  it('gives nothing before any goal', () => {
    expect(goalStartOf([])).toBeNull();
  });
});

describe('goalStartWeighIn', () => {
  const began = new Date('2026-11-10T09:00:00Z');
  const weighIn = (weight: number, loggedAt: string) => ({ weight, loggedAt });

  it('starts from the weigh-in made just before the goal, not a heavier later one', () => {
    const history = [
      weighIn(96, '2026-11-14T07:00:00Z'),
      weighIn(98, '2026-11-12T07:00:00Z'),
      weighIn(96, '2026-11-10T08:50:00Z'),
      weighIn(97, '2026-11-08T07:00:00Z'),
    ];
    expect(goalStartWeighIn(history, began)?.weight).toBe(96);
    expect(goalStartWeighIn(history, began)?.loggedAt).toBe(
      '2026-11-10T08:50:00Z',
    );
  });

  it('skips a weigh-in more than a week older than the goal', () => {
    const history = [
      weighIn(98, '2026-11-14T07:00:00Z'),
      weighIn(95, '2026-11-12T07:00:00Z'),
      weighIn(90, '2026-11-03T08:59:00Z'),
    ];
    expect(goalStartWeighIn(history, began)?.weight).toBe(95);
  });

  it('keeps a weigh-in exactly a week older than the goal', () => {
    const history = [
      weighIn(95, '2026-11-12T07:00:00Z'),
      weighIn(90, '2026-11-03T09:00:00Z'),
    ];
    expect(goalStartWeighIn(history, began)?.weight).toBe(90);
  });

  it('gives nothing without a weigh-in', () => {
    expect(goalStartWeighIn([], began)).toBeUndefined();
  });
});

describe('goalPaceOf', () => {
  it('keeps the pace saved when the goal offers it, else its default', () => {
    expect(goalPaceOf('LOSE_FAT', 0.25)).toBe(0.25);
    expect(goalPaceOf('LOSE_FAT', 1)).toBe(0.5);
    expect(goalPaceOf('GAIN_MUSCLE', null)).toBe(0.25);
  });
});

describe('aimedWeeklyKg', () => {
  it('loses, gains or holds the share of the weight the pace says', () => {
    expect(aimedWeeklyKg('LOSE_FAT', 0.5, 80)).toBeCloseTo(-0.4);
    expect(aimedWeeklyKg('GAIN_MUSCLE', 0.25, 80)).toBeCloseTo(0.2);
    expect(aimedWeeklyKg('MAINTAIN', 0, 80)).toBe(0);
  });
});

describe('goalsOn', () => {
  const entry = (
    day: number,
    hour: number,
    kcal: number,
    protein: number | null = null,
  ): GoalEntry => ({
    kcal,
    protein,
    carbs: null,
    fat: null,
    startDate: new Date(2026, 10, day, hour).toISOString(),
  });
  const goals = (kcal: number, protein: number | null = null) => ({
    kcal,
    protein,
    carbs: null,
    fat: null,
  });
  const CURRENT = goals(1800, 160);
  const HISTORY = [
    entry(1, 8, 2000, 150),
    entry(10, 20, 2200, 150),
    entry(20, 8, 1800, 150),
  ];

  it('gives the goals in force on a past day', () => {
    expect(goalsOn(HISTORY, '2026-11-05', CURRENT)).toEqual(goals(2000, 150));
    expect(goalsOn(HISTORY, '2026-11-09', CURRENT)).toEqual(goals(2000, 150));
  });

  it('counts a goal changed during a day for that whole day', () => {
    expect(goalsOn(HISTORY, '2026-11-10', CURRENT)).toEqual(goals(2200, 150));
  });

  it('gives the current goals from the latest change on', () => {
    expect(goalsOn(HISTORY, '2026-11-20', CURRENT)).toEqual(CURRENT);
    expect(goalsOn(HISTORY, '2026-11-29', CURRENT)).toEqual(CURRENT);
  });

  it('gives the first goal to a day before any change', () => {
    expect(goalsOn(HISTORY, '2026-10-15', CURRENT)).toEqual(goals(2000, 150));
  });

  it('fills a macro left empty with the next one known, else the current one', () => {
    const history = [
      { ...entry(1, 8, 2000), carbs: null },
      { ...entry(10, 8, 2200), carbs: 250 },
      entry(20, 8, 1800, 150),
    ];

    expect(goalsOn(history, '2026-11-05', CURRENT)).toEqual({
      kcal: 2000,
      protein: 150,
      carbs: 250,
      fat: null,
    });
  });

  it('gives the current goals without any history', () => {
    expect(goalsOn([], '2026-11-05', CURRENT)).toEqual(CURRENT);
  });
});
