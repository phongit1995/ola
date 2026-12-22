import { recipeOutputs } from './FarmCatalog';
import type { FarmGame } from './FarmGame';

/** The machine to visit when a feed has run out: one that already holds some, otherwise the first that can make it. */
export function feedSource(game: FarmGame, feed: string) {
  const recipe = game.catalog.products.find(r => recipeOutputs(r).some(output => output.key === feed));
  if (!recipe) return null;
  const mills = game.state.machines.filter(machine => machine.type === recipe.machine),
    holding = mills.find(machine => machine.tray.some(batch => batch.product === recipe.id)),
    machine = holding ?? mills.find(mill => game.canQueue(mill)) ?? mills[0];
  return machine ? { machineId: machine.id, recipeId: recipe.id, ready: !!holding } : null;
}
