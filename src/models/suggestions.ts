import { z } from 'zod';
import { db } from '@/lib/db';
import { NotFoundError } from '@/lib/errors';
import { importRecipes, RecipeInputSchema } from '@/lib/recipe-import';
import { PlanAddInput } from '@/schemas';
import { normalizeIngredientName } from './ingredient';
import { addPlanEntry } from './plan';

// Meals picked from the offers suggestion sheet: one of the household's recipes, or a new one.
export const AddSuggestionsInput = z
  .array(
    z
      .object({
        date: PlanAddInput.shape.date,
        slot: PlanAddInput.shape.slot,
        recipe_id: z.number().int().positive().optional(),
        new_recipe: RecipeInputSchema.optional(),
      })
      .refine((s) => (s.recipe_id == null) !== (s.new_recipe == null), 'recipe_id or new_recipe'),
  )
  .min(1)
  .max(14);

/** Adds the picked meals to the plan, creating the new recipes first. All or nothing. */
export function addSuggestions(householdId: number, items: z.infer<typeof AddSuggestionsInput>): void {
  const recipeById = db.prepare('SELECT id, base_servings FROM recipes WHERE id = ? AND household_id = ?');
  const recipeByName = db.prepare(
    'SELECT id, base_servings FROM recipes WHERE household_id = ? AND LOWER(name) = LOWER(?)',
  );
  const knownIngredient = db.prepare('SELECT 1 FROM ingredients WHERE LOWER(name) = LOWER(?)');

  db.transaction(() => {
    for (const { date, slot, recipe_id, new_recipe } of items) {
      if (new_recipe) {
        // The ingredient catalogue is shared: a one-week offer must not move a
        // known ingredient to another supermarket or into the pantry.
        const ingredients = new_recipe.ingredients.map((i) =>
          knownIngredient.get(normalizeIngredientName(i.name))
            ? { ...i, supermarket: undefined, is_pantry: undefined }
            : i,
        );
        importRecipes(householdId, [{ ...new_recipe, ingredients }]);
      }
      const recipe = (
        new_recipe ? recipeByName.get(householdId, new_recipe.name.trim()) : recipeById.get(recipe_id, householdId)
      ) as { id: number; base_servings: number } | undefined;
      if (!recipe) throw new NotFoundError('Recipe not found in this household');
      addPlanEntry(householdId, { date, slot, recipe_id: recipe.id, servings: recipe.base_servings });
    }
  })();
}
