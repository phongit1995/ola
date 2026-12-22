import { countdown, remainingSeconds } from './Countdown';
import { recipeInputs, recipeOutputs } from './FarmCatalog';
import type { FarmGame } from './FarmGame';
import { t } from './i18n/I18n';

/** One line on what the farm needs next: finished work first, then what a new farm lacks, then hungry animals. */
export function nextStep(game: FarmGame, speed: number): string {
  const { state, catalog } = game,
    { time, coins } = state,
    beds = state.plots.filter(plot => plot.group === 'crop' && plot.unlocked),
    pens = state.plots.filter(plot => plot.residents);
  const finished = pens.find(pen => pen.residents!.animals.some(animal => animal.job && animal.job.ready <= time));
  if (finished) return t('hint.collectAnimals', { pen: game.penName(finished.id) });
  if (beds.some(bed => game.isReady(bed))) return t('hint.ripe');
  const stopped = state.machines.find(machine => !machine.job && !game.trayHasRoomForQueued(machine)),
    holding = stopped ?? state.machines.find(machine => machine.tray.length);
  if (holding) return t(stopped ? 'hint.trayFull' : 'hint.collectMachine', { machine: game.machineName(holding) });

  const animals = catalog.livestock ?? [],
    makes = (key: string) => catalog.products.find(recipe => recipeOutputs(recipe).some(output => output.key === key));
  const affordable = (offer: { unlocked: boolean; price: number | null }): boolean =>
    offer.unlocked && offer.price !== null && coins >= offer.price;
  const mill = animals[0] && makes(animals[0].feed);
  if (!game.animalPurchasingReady && mill && affordable(game.machineConstructionOffer(mill.machine)))
    return t('hint.buildMill');
  if (!pens.length && animals[0] && affordable(game.penConstructionOffer(animals[0].key))) return t('hint.buildCoop');

  for (const pen of pens) {
    const herd = pen.residents!,
      type = animals.find(animal => animal.key === herd.species);
    if (!type || herd.animals.every(animal => animal.job)) continue;
    if (game.quantity(type.feed) >= game.feedPerAnimal(type.key))
      return t('hint.feedAnimals', { pen: game.penName(pen.id) });
    const recipe = makes(type.feed),
      mills = state.machines.filter(machine => machine.type === recipe?.machine),
      coming = mills.some(machine => [machine.job, ...machine.waiting].some(job => job?.product === recipe?.id)),
      free = mills.find(machine => game.canQueue(machine));
    if (recipe && free && !coming && game.recipeUnlockStatus(recipe.id).unlocked && game.has(recipeInputs(recipe)))
      return t('hint.makeFeed', { machine: game.machineName(free), feed: recipe.name.toLowerCase() });
  }

  if (beds.some(bed => bed.crop === null)) {
    const seeds = catalog.farm.filter(seed => seed.group === 'crop' && game.cropUnlockStatus(seed.id).unlocked);
    if (seeds.some(seed => coins >= seed.price) || game.canRescue()) return t('hint.pickPlot');
    if (game.items.some(item => game.quantity(item.key) > 0)) return t('hint.sell');
  }
  const growing = beds.filter(bed => bed.crop !== null);
  if (!growing.length) return '';
  const soonest = Math.min(...growing.map(bed => bed.ready));
  return t('hint.growing', { time: countdown(remainingSeconds(soonest, time, speed)) });
}
