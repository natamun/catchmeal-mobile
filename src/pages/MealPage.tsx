import { useLocation, useNavigate, useParams } from 'react-router';

import { useFlow } from '../components/layout/flowContext';
import { LibraryItemPage } from '../components/layout/LibraryItemPage';
import { MealForm } from '../components/meal/MealForm';
import { STORED } from '../hooks/stored';
import { useListQuery } from '../hooks/useQuery';
import { useGoBack } from '../routing/navigation';
import { PATHS } from '../routing/paths';
import { mealPath } from '../routing/recipes';

/** What the page is opened with: a new meal can start as a copy. */
interface MealState {
  copyOf?: number;
}

/**
 * /food/meal/:mealId: a library meal to edit, or "new" to write one, maybe
 * as a copy of another. Slides in over the food page.
 */
export default function MealPage() {
  // A copy opens on the same route: the page starts again for it.
  return <MealScreen key={useLocation().key} />;
}

function MealScreen() {
  const { mealId = '' } = useParams();
  const state = useLocation().state as MealState | null;
  const navigate = useNavigate();
  const flow = useFlow();
  const meals = useListQuery(STORED.libraryMeals);
  const foods = useListQuery(STORED.foods);
  const backToFood = useGoBack(PATHS.food);
  const close = () => flow.close(backToFood);
  const copyOf =
    (mealId === 'new' &&
      meals.items.find((meal) => meal.id === state?.copyOf)) ||
    null;

  return (
    <LibraryItemPage
      id={mealId}
      items={meals.items}
      isReady={!meals.isLoading && !foods.isLoading}
      hasError={meals.hasError || foods.hasError}
      title="Repas"
      subtitle="Bibliothèque"
      loadError="Impossible de charger le repas. Réessayez."
      gone="Ce repas n'existe plus."
      onClose={close}
    >
      {(opened) => (
        <MealForm
          meal={opened}
          copyOf={copyOf}
          foodItems={foods.items}
          onClose={close}
          onCopy={() =>
            void navigate(mealPath('new'), {
              state: { copyOf: opened?.id } satisfies MealState,
            })
          }
          onDone={close}
        />
      )}
    </LibraryItemPage>
  );
}
