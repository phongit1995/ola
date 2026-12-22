import { orderedCrops, type FarmGame } from './FarmGame';
import { t } from './i18n/I18n';

/** What the levels after `from` up to `to` newly let the player plant, make or buy, ready to show by name. */
export function levelUnlocks(game: FarmGame, from: number, to: number): string[] {
  const reached = (level: number): boolean => level > from && level <= to,
    names: string[] = [];
  for (const crop of game.catalog.farm) if (reached(crop.requiredLevel ?? 1)) names.push(crop.name);
  for (const type of game.machineTypes) {
    const offer = game.machineConstructionOffer(type.id);
    if (offer.unlocked && reached(offer.requiredLevel))
      names.push(offer.count ? `${type.name} ${offer.count + 1}` : type.name);
  }
  for (const species of new Set((game.catalog.residentPens ?? []).map(site => site.species))) {
    const offer = game.penConstructionOffer(species);
    if (offer.unlocked && reached(offer.requiredLevel) && offer.plotId !== undefined)
      names.push(game.penName(offer.plotId));
  }
  for (const recipe of game.catalog.products)
    if (
      reached(recipe.requiredLevel ?? 1) &&
      game.recipeUnlockStatus(recipe.id).unlocked &&
      game.state.machines.some(machine => machine.type === recipe.machine)
    )
      names.push(recipe.name);
  const field = game.nextLockedCrop();
  if (field) {
    const offer = game.fieldUnlockOffer(field.id);
    if (offer.unlocked && reached(offer.requiredLevel))
      names.push(t('levelUp.field', { number: orderedCrops(game.state.plots).indexOf(field) + 1 }));
  }
  for (const plot of game.state.plots) {
    const pen = plot.residents;
    if (!pen || pen.capacity >= game.penCapacityLimit(pen.species)) continue;
    const slot = game.penSlotUnlockStatus(plot.id, pen.capacity);
    if (slot.unlocked && reached(slot.requiredLevel)) names.push(t('levelUp.slot', { name: game.penName(plot.id) }));
  }
  for (const machine of game.state.machines) {
    if (machine.capacity >= game.queueCapacityLimit(machine.type)) continue;
    const slot = game.queueSlotUnlockStatus(machine.id, machine.capacity);
    if (slot.unlocked && reached(slot.requiredLevel))
      names.push(t('levelUp.slot', { name: game.machineName(machine) }));
  }
  return names;
}

/** Every building and recipe that is open now, by a stable id; compared around an action to find what it opened. */
export function gatedUnlocks(game: FarmGame): Map<string, string> {
  const open = new Map<string, string>();
  for (const type of game.machineTypes)
    if (game.machineConstructionOffer(type.id).unlocked) open.set(`machine:${type.id}`, type.name);
  for (const species of new Set((game.catalog.residentPens ?? []).map(site => site.species))) {
    const offer = game.penConstructionOffer(species);
    if (offer.unlocked && offer.plotId !== undefined) open.set(`pen:${species}`, game.penName(offer.plotId));
  }
  for (const recipe of game.catalog.products)
    if (
      game.recipeUnlockStatus(recipe.id).unlocked &&
      game.state.machines.some(machine => machine.type === recipe.machine)
    )
      open.set(`recipe:${recipe.id}`, recipe.name);
  return open;
}
