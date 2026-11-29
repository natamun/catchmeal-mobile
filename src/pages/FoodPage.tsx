import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { FoodItemForm } from '../components/food/FoodItemForm';
import { FoodItemList } from '../components/food/FoodItemList';
import { FoodSheet } from '../components/food/FoodSheet';
import { MealList } from '../components/meal/MealList';
import { RecipeList } from '../components/recipe/RecipeList';
import { ShoppingTab } from '../components/shopping/ShoppingTab';
import { AddCircleButton } from '../components/ui/AddCircleButton';
import { PillTabs } from '../components/ui/PillTabs';
import type { FoodItem } from '../data/types/food';
import { STORED } from '../hooks/stored';
import { useHideOnScroll } from '../hooks/useHideOnScroll';
import { useListQuery } from '../hooks/useQuery';
import { prepareBarcodeScanner } from '../native/barcodeScanner';
import { mealPath, recipePath } from '../routing/recipes';

type Tab = 'food' | 'meal' | 'recipe' | 'shopping';

const TAB_OPTIONS: { value: Tab; label: string }[] = [
  { value: 'food', label: 'Aliments' },
  { value: 'meal', label: 'Repas' },
  { value: 'recipe', label: 'Recettes' },
  { value: 'shopping', label: 'Courses' },
];

/**
 * Food page with four tabs: the food library, the library meals and the
 * recipes, each with its create and edit dialog or page, and the shopping
 * list. The tabs hide while a list scrolls down and come back as soon as it
 * scrolls up; another tab starts at the top of its list.
 */
export default function FoodPage() {
  const [activeTab, setActiveTab] = useState<Tab>('food');
  const tabsRef = useRef<HTMLDivElement>(null);
  useHideOnScroll(tabsRef);
  const foods = useListQuery(STORED.foods);
  const foodUsage = useListQuery(STORED.foodUsage);
  const meals = useListQuery(STORED.libraryMeals);
  const recipes = useListQuery(STORED.recipes);
  const navigate = useNavigate();
  const [editingItem, setEditingItem] = useState<FoodItem | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [sheetItem, setSheetItem] = useState<FoodItem | null>(null);
  const sheetRef = useRef<HTMLDialogElement>(null);

  // Google's scanner needs its module on the phone: check it once the app is up.
  useEffect(() => {
    const timer = setTimeout(
      () => void prepareBarcodeScanner().catch(() => undefined),
      2000,
    );
    return () => clearTimeout(timer);
  }, []);

  const openDialog = (item: FoodItem | null) => {
    setEditingItem(item);
    dialogRef.current?.showModal();
  };

  const openSheet = (item: FoodItem) => {
    setSheetItem(item);
    sheetRef.current?.showModal();
  };

  const changeTab = (tab: Tab) => {
    setActiveTab(tab);
    tabsRef.current?.closest('[data-tab-scroller]')?.scrollTo({ top: 0 });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Laid out as before at rest; once scrolled, it sticks with 8 px of
          the page above the tabs, its top padding gone under the edge, and
          slides up out of sight while the list goes down. */}
      <div
        ref={tabsRef}
        className="sticky -top-4 z-10 -mx-6 -mt-6 -mb-2 bg-theme-50 px-6 pt-6 pb-2 transition-transform duration-200 ease-out data-[hidden=true]:-translate-y-full"
      >
        <PillTabs
          name="foodPageTab"
          options={TAB_OPTIONS}
          value={activeTab}
          onChange={changeTab}
          fill
        />
      </div>

      <FoodItemForm
        dialogRef={dialogRef}
        editingItem={editingItem}
        foodItems={foods.items}
        existingAction={{ label: 'Voir l’aliment', onSelect: openSheet }}
      />

      <FoodSheet
        dialogRef={sheetRef}
        food={sheetItem}
        usage={foodUsage.items.find((u) => u.foodItemId === sheetItem?.id)}
        onEdit={(item) => {
          sheetRef.current?.close();
          openDialog(item);
        }}
      />

      <div key={activeTab} className="animate-fade-in-up">
        {activeTab === 'food' ? (
          <FoodItemList
            items={foods.items}
            isLoading={foods.isLoading}
            loadError={
              foods.hasError ? 'Impossible de charger les aliments.' : null
            }
            onRetry={foods.retry}
            headerAction={<AddCircleButton onClick={() => openDialog(null)} />}
            usage={foodUsage.items}
            onOpen={openSheet}
          />
        ) : activeTab === 'shopping' ? (
          <ShoppingTab foodItems={foods.items} />
        ) : activeTab === 'recipe' ? (
          <RecipeList
            recipes={recipes.items}
            isLoading={recipes.isLoading}
            loadError={
              recipes.hasError ? 'Impossible de charger les recettes.' : null
            }
            onRetry={recipes.retry}
            headerAction={
              <AddCircleButton
                onClick={() => void navigate(recipePath('new'))}
              />
            }
            onOpen={(recipe) => void navigate(recipePath(recipe.id))}
          />
        ) : (
          <MealList
            meals={meals.items}
            isLoading={meals.isLoading}
            loadError={
              meals.hasError ? 'Impossible de charger les repas.' : null
            }
            onRetry={meals.retry}
            headerAction={
              <AddCircleButton onClick={() => void navigate(mealPath('new'))} />
            }
            onOpen={(meal) => void navigate(mealPath(meal.id))}
          />
        )}
      </div>
    </div>
  );
}
