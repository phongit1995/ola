import type { ProductionContext, ReturnTarget } from './ProductionNavigation.types';
import { t } from '../../core/i18n/I18n';

/**
 * Where "back to ..." leads: the recipe an ingredient trip started from while one is under way, otherwise the pinned
 * recipe. A trip ends when the player gets back or opens a workshop by hand; a pin stays until it is taken off.
 */
export function returnTarget(state: ProductionContext['state']): ReturnTarget | null {
  if (state.recipeReturnMachineId >= 0)
    return { machineId: state.recipeReturnMachineId, recipeId: state.recipeReturnRecipeId };
  return state.pinnedRecipeId ? { machineId: state.pinnedMachineId, recipeId: state.pinnedRecipeId } : null;
}

/** Keep the original paid machine/selected recipe while inspecting a chain of ingredient sources. */
export function rememberProductionTarget(ctx: ProductionContext, machineId: number, recipeId: number): void {
  if (ctx.state.recipeReturnMachineId >= 0) return;
  ctx.state.recipeReturnMachineId = machineId;
  ctx.state.recipeReturnRecipeId = recipeId;
}

export function endIngredientTrip(state: ProductionContext['state']): void {
  state.recipeReturnMachineId = -1;
  state.recipeReturnRecipeId = 0;
}

export function returnToProduction(ctx: ProductionContext): void {
  const { state, game, app } = ctx,
    where = returnTarget(state);
  const target = where && game.state.machines.find(machine => machine.id === where.machineId);
  if (where && target) {
    state.machineId = target.id;
    state.selectedRecipeId = where.recipeId;
  }
  endIngredientTrip(state);
  state.factoryRecipesExpanded = false;
  app.open('factory');
}

export function productionReturnLabel(ctx: ProductionContext): string {
  const recipe = ctx.game.product(returnTarget(ctx.state)?.recipeId ?? 0);
  return recipe ? t('factory.backTo', { name: recipe.name }) : t('factory.backToBuilding');
}
