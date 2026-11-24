import { describe, expect, it } from 'vitest';

import { nutritionFor, sumNutrition } from './nutrition';

const RICE = { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 };

describe('nutritionFor', () => {
  it('scales values given per 100 g to the quantity eaten', () => {
    expect(nutritionFor(RICE, 250, 100)).toEqual({
      kcal: 325,
      protein: 2.7 * 2.5,
      carbs: 70,
      fat: 0.3 * 2.5,
    });
  });

  it('keeps only the calories and the macros of what it is given', () => {
    const food = { ...RICE, id: 7, name: 'Riz' };

    expect(Object.keys(nutritionFor(food, 1, 1))).toEqual([
      'kcal',
      'protein',
      'carbs',
      'fat',
    ]);
  });
});

describe('sumNutrition', () => {
  it('adds up every line, and gives zero for none', () => {
    expect(sumNutrition([RICE, RICE])).toEqual({
      kcal: 260,
      protein: 5.4,
      carbs: 56,
      fat: 0.6,
    });
    expect(sumNutrition([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });
});
