import { useEffect, useRef, useState } from 'react';

import { listFoodItems } from '../components/food/api';
import { listMealsOnDate } from '../components/meal/api';
import { listBatches, listRecipes } from '../components/recipe/api';
import type { FoodItem } from '../data/types/food';
import type { Meal } from '../data/types/meal';
import type { Batch, Recipe } from '../data/types/recipe';
import { toDateKey } from '../utils/dateKey';
import { createDayLoader } from './dayLoader';
import { useDataVersion } from './useDataVersion';

const PREFETCH_DELAY_MS = 200;
const NO_MEALS: Meal[] = [];

type DayLoader = ReturnType<typeof createDayLoader<Meal[]>>;

/** The errors without the one of a day, the same object when it had none. */
function withoutDay(errors: Record<string, string>, dayKey: string) {
  if (!(dayKey in errors)) return errors;
  const next = { ...errors };
  delete next[dayKey];
  return next;
}

/**
 * Date key of the day before (-1) or after (+1). Noon avoids any shift around
 * daylight saving time.
 */
function neighbourKey(dateKey: string, offset: number) {
  const day = new Date(`${dateKey}T12:00:00`);
  day.setDate(day.getDate() + offset);
  return toDateKey(day);
}

/**
 * The journal of one day plus the food and recipe libraries and the batches
 * of the recipes cooked. Each day is cached once loaded,
 * and the days before and after are prefetched right after, so moving from day
 * to day is instant.
 */
export function useDailyMeals(date: Date) {
  const dateKey = toDateKey(date);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [foodsError, setFoodsError] = useState<string | null>(null);
  const [foodsAttempt, setFoodsAttempt] = useState(0);
  const [days, setDays] = useState<Record<string, Meal[]>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  // One loader for the whole life of the hook: a day still loading when the
  // user moves on is kept, it is only dropped when the page closes.
  const loader = useRef<DayLoader | null>(null);
  const version = useDataVersion();

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      listFoodItems(controller.signal),
      listRecipes(controller.signal),
      listBatches(controller.signal),
    ])
      .then(([foods, library, cooked]) => {
        setFoodItems(foods);
        setRecipes(library);
        setBatches(cooked);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setFoodsError('Impossible de charger les aliments.');
      });
    return () => controller.abort();
  }, [foodsAttempt, version]);

  useEffect(() => {
    const dayLoader = createDayLoader((dayKey) => listMealsOnDate(dayKey), {
      loaded: (dayKey, meals) => {
        setDays((prev) => ({ ...prev, [dayKey]: meals }));
        setErrors((prev) => withoutDay(prev, dayKey));
      },
      failed: (dayKey) =>
        setErrors((prev) => ({
          ...prev,
          [dayKey]: 'Impossible de charger le journal.',
        })),
    });
    loader.current = dayLoader;
    return () => dayLoader.stop();
  }, []);

  // After a change elsewhere, the cached days are out of date: read the shown
  // one again (its old meals stay on screen meanwhile) and forget the others.
  const seenVersion = useRef(version);
  useEffect(() => {
    if (seenVersion.current === version) return;
    seenVersion.current = version;
    loader.current?.changed(dateKey);
  }, [version, dateKey]);

  useEffect(() => {
    loader.current?.show(dateKey);

    const timer = setTimeout(() => {
      [-1, 1].forEach((offset) =>
        loader.current?.show(neighbourKey(dateKey, offset)),
      );
    }, PREFETCH_DELAY_MS);

    return () => clearTimeout(timer);
  }, [dateKey]);

  const meals = days[dateKey];
  const dayError = errors[dateKey];

  return {
    meals: meals ?? NO_MEALS,
    foodItems,
    recipes,
    batches,
    isReady: meals !== undefined,
    isLoading: meals === undefined && dayError === undefined,
    loadError: dayError ?? foodsError,
    retry: () => {
      if (foodsError !== null) {
        setFoodsError(null);
        setFoodsAttempt((attempt) => attempt + 1);
      }
      setErrors((prev) => withoutDay(prev, dateKey));
      loader.current?.load(dateKey);
    },
  };
}
