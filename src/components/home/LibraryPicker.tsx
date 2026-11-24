import { useState, type ReactNode } from 'react';

import type { FoodUsage } from '../../data/foodItems';
import type { FoodItem } from '../../data/types/food';
import type { Meal } from '../../data/types/meal';
import type { Batch, Recipe } from '../../data/types/recipe';
import { readShared } from '../../hooks/sharedReads';
import { STORED } from '../../hooks/stored';
import { useListQuery, useQuery } from '../../hooks/useQuery';
import { useToggleSet } from '../../hooks/useToggleSet';
import { FoodItemList } from '../food/FoodItemList';
import { FlowHeader } from '../layout/FlowHeader';
import {
  buildDrafts,
  newLeftoverDraft,
  type MealItemDraft,
} from '../meal/draft';
import { MealList } from '../meal/MealList';
import { RecipeList } from '../recipe/RecipeList';
import { PillTabs } from '../ui/PillTabs';
import { SelectToggle } from '../ui/SelectToggle';
import { LeftoverList } from './LeftoverList';
import { SelectionBar } from './SelectionBar';

/** The library the picker offers, read with the other screens' lists. */
const PICKER_LIBRARY = {
  key: 'pickerLibrary',
  read: () =>
    Promise.all([
      readShared(STORED.foods),
      readShared(STORED.libraryMeals),
      readShared(STORED.recipes),
      readShared(STORED.foodUsage),
    ]),
};
const NO_LIBRARY: [FoodItem[], Meal[], Recipe[], FoodUsage[]] = [
  [],
  [],
  [],
  [],
];
const NO_LEFTOVERS = {
  key: 'noLeftovers',
  read: () => Promise.resolve<Batch[]>([]),
};

type PickerTab = 'food' | 'meal' | 'recipe' | 'leftover';

const TAB_OPTIONS: { value: PickerTab; label: string }[] = [
  { value: 'food', label: 'Aliments' },
  { value: 'meal', label: 'Repas' },
  { value: 'recipe', label: 'Recettes' },
];

interface LibraryPickerProps {
  title: string;
  subtitle: string;
  onClose: () => void;
  /** Offers the leftovers above the library (the journal). */
  withLeftovers?: boolean;
  /** Changes the drafts picked before the second step, if needed. */
  prepare?: (items: MealItemDraft[]) => MealItemDraft[];
  /** The second step, from the drafts picked: the quantities, then saving. */
  renderReview: (items: MealItemDraft[]) => ReactNode;
}

/**
 * Page content that picks foods, library meals and recipes in two steps:
 * select them in three tabs (four with the leftovers, for the journal),
 * then the second step, such as checking the quantities before saving.
 */
export function LibraryPicker({
  title,
  subtitle,
  onClose,
  withLeftovers = false,
  prepare = (items) => items,
  renderReview,
}: LibraryPickerProps) {
  // Read once when the picker opens: what is picked stays as it was shown.
  const library = useQuery(PICKER_LIBRARY, { live: false });
  const [foodItems, templates, recipes, foodUsage] = library.data ?? NO_LIBRARY;
  const isLoading = library.isLoading;
  const loadError = library.hasError
    ? 'Impossible de charger la bibliothèque. Réessayez.'
    : null;
  const [tab, setTab] = useState<PickerTab>('food');
  const [selectedFoodIds, toggleFood] = useToggleSet<number>();
  const [selectedMealIds, toggleMeal] = useToggleSet<number>();
  const [selectedRecipeIds, toggleRecipe] = useToggleSet<number>();
  const [selectedBatchIds, toggleBatch] = useToggleSet<number>();
  const leftovers = useListQuery(
    withLeftovers ? STORED.leftovers : NO_LEFTOVERS,
  );
  const [review, setReview] = useState<{
    key: number;
    items: MealItemDraft[];
  } | null>(null);

  // A leftover eaten meanwhile is no longer picked.
  const pickedLeftovers = leftovers.items.filter((batch) =>
    selectedBatchIds.has(batch.id),
  );
  const selectedCount =
    selectedFoodIds.size +
    selectedMealIds.size +
    selectedRecipeIds.size +
    pickedLeftovers.length;

  const openReview = () => {
    const fromLeftovers = pickedLeftovers.flatMap((batch) => {
      const recipe = recipes.find(({ id }) => id === batch.recipeId);
      return recipe ? [newLeftoverDraft(batch, recipe)] : [];
    });
    const fromLibrary = buildDrafts(
      {
        foods: foodItems.filter((food) => selectedFoodIds.has(food.id)),
        recipes: recipes.filter((recipe) => selectedRecipeIds.has(recipe.id)),
        meals: templates.filter((meal) => selectedMealIds.has(meal.id)),
      },
      { foodItems, recipes },
    );
    const items = [...fromLeftovers, ...fromLibrary];
    setReview((prev) => ({ key: (prev?.key ?? 0) + 1, items: prepare(items) }));
  };

  const header = (
    <FlowHeader
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      onBack={review ? () => setReview(null) : undefined}
    />
  );

  if (review) {
    return (
      <div className="flex flex-1 flex-col gap-4">
        {header}
        <div key={review.key} className="flex flex-1 animate-step-in flex-col">
          {renderReview(review.items)}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {header}
      <PillTabs
        name="mealPickerTab"
        options={
          withLeftovers
            ? [...TAB_OPTIONS, { value: 'leftover', label: 'Préparé' }]
            : TAB_OPTIONS
        }
        value={tab}
        onChange={setTab}
        className="self-start"
      />

      <div key={tab} className="animate-fade-in-up">
        {tab === 'leftover' ? (
          <LeftoverList
            leftovers={leftovers.items}
            isLoading={leftovers.isLoading}
            isSelected={(batch) => selectedBatchIds.has(batch.id)}
            onToggle={(batch) => toggleBatch(batch.id)}
          />
        ) : tab === 'food' ? (
          <FoodItemList
            items={foodItems}
            isLoading={isLoading}
            loadError={loadError}
            usage={foodUsage}
            renderAction={(food) => (
              <SelectToggle
                selected={selectedFoodIds.has(food.id)}
                onToggle={() => toggleFood(food.id)}
              />
            )}
          />
        ) : tab === 'meal' ? (
          <MealList
            meals={templates}
            isLoading={isLoading}
            loadError={loadError}
            renderAction={(meal) => (
              <SelectToggle
                selected={selectedMealIds.has(meal.id)}
                onToggle={() => toggleMeal(meal.id)}
              />
            )}
          />
        ) : (
          <RecipeList
            recipes={recipes}
            isLoading={isLoading}
            loadError={loadError}
            renderAction={(recipe) => (
              <SelectToggle
                selected={selectedRecipeIds.has(recipe.id)}
                onToggle={() => toggleRecipe(recipe.id)}
              />
            )}
          />
        )}
      </div>

      <SelectionBar count={selectedCount} onNext={openReview} />
    </div>
  );
}
