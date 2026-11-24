import type { FoodItem } from '../../data/types/food';
import type { Recipe } from '../../data/types/recipe';
import { useProfile } from '../profile/profileContext';
import { AiCard } from '../ui/AiCard';
import { buildRecipePrompt } from './recipePrompt';

interface Props {
  recipe: Recipe;
  foodItems: FoodItem[];
}

/**
 * Shares the recipe with the goal and the daily targets
 * (buildRecipePrompt), to paste into an AI chat, like the stats summary.
 */
export function RecipeAiCard({ recipe, foodItems }: Props) {
  const { profile } = useProfile();
  return (
    <AiCard
      shares={[
        {
          label: 'Partager la recette',
          text: () => buildRecipePrompt(recipe, foodItems, profile),
        },
      ]}
    />
  );
}
