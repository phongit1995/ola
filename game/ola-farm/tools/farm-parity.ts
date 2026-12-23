/** Plays seeded random farms with the game's own rules, so the Go port can be replayed against every step. */
import { createHash } from 'node:crypto';
import { applyAction } from '../assets/farm/scripts/core/FarmActions';
import { FarmGame } from '../assets/farm/scripts/core/FarmGame';
import { FARM_LAYOUT, snapPosition } from '../assets/farm/scripts/core/BuildingPlacement';
import type { FarmAction } from '../assets/farm/scripts/core/types/ActionTypes';
import type { FarmCatalog } from '../assets/farm/scripts/core/types/CatalogTypes';
import type { FarmState } from '../assets/farm/scripts/core/types/StateTypes';

interface ParityGame {
  name: string;
  start: FarmState;
  /** [milliseconds waited, action, '' or 'error', hash of the state afterwards] */
  steps: [number, FarmAction, string, string][];
  end: FarmState;
}

const STARTS: { name: string; steps: number; coins: number; diamonds: number; xp: number; occupy?: boolean }[] = [
  { name: 'broke', steps: 80, coins: -700, diamonds: 0, xp: 0 },
  { name: 'new farm', steps: 700, coins: 0, diamonds: 0, xp: 0 },
  { name: 'level 12', steps: 700, coins: 20_000, diamonds: 400, xp: 1000 },
  { name: 'level 30', steps: 900, coins: 300_000, diamonds: 4000, xp: 60_000 },
  { name: 'occupied sites', steps: 170, coins: 5_000_000, diamonds: 100, xp: 3_000_000, occupy: true },
  { name: 'level 60', steps: 1100, coins: 2_000_000, diamonds: 30_000, xp: 1_500_000 },
];

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map(key => [key, sorted((value as Record<string, unknown>)[key])])
  );
}
const hash = (state: FarmState): string =>
  createHash('sha256')
    .update(JSON.stringify(sorted(state)))
    .digest('hex')
    .slice(0, 12);

function random(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nextAction(game: FarmGame, next: () => number): FarmAction {
  const s = game.state,
    pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)],
    catalog = game.catalog;
  const plot = (): number => pick(s.plots).id,
    pen = (): number => pick(s.plots.filter(p => p.residents) ?? s.plots)?.id ?? plot(),
    machine = () => pick(s.machines) ?? { id: 99, job: null, waiting: [], tray: [], type: 1 },
    animal = (id: number) => pick(s.plots.find(p => p.id === id)?.residents?.animals ?? [])?.id ?? 7;
  const roll = next();
  if (roll < 0.2)
    return {
      type: 'plant',
      plot: pick(s.plots.filter(p => p.group === 'crop' && p.unlocked)).id,
      crop: pick(catalog.farm).id,
    };
  if (roll < 0.34) {
    const ripe = s.plots.filter(p => game.isReady(p));
    return { type: 'harvest', plot: ripe.length ? pick(ripe).id : plot() };
  }
  if (roll < 0.36) {
    const growing = s.plots.filter(p => p.crop !== null && !game.isReady(p));
    return { type: 'cancel', plot: pick(growing)?.id ?? plot() };
  }
  if (roll < 0.39) return { type: 'boost', plot: pick(s.plots.filter(p => p.crop !== null))?.id ?? plot() };
  if (roll < 0.44) return { type: 'improve', plot: game.nextLockedCrop()?.id ?? plot() };
  if (roll < 0.445) return { type: 'improve', plot: plot() };
  if (roll < 0.45 || game.canRescue()) return { type: 'rescue' };
  if (roll < 0.453) return { type: 'dismissGuide' };
  if (roll < 0.58) {
    const m = machine(),
      recipe = pick(catalog.products.filter(r => r.machine === m.type));
    return next() < 0.15
      ? { type: 'produce', recipe: pick(catalog.products).id }
      : { type: 'produce', recipe: recipe?.id ?? 1, machine: m.id };
  }
  if (roll < 0.62) {
    const m = pick(s.machines.filter(m => m.tray.length)) ?? machine();
    return next() < 0.5
      ? { type: 'collect', machine: m.id }
      : { type: 'collect', machine: m.id, batch: pick(m.tray)?.id ?? 3 };
  }
  if (roll < 0.65) return { type: 'collectAll', machine: machine().id };
  if (roll < 0.665) {
    const m = pick(s.machines.filter(m => m.waiting.length)) ?? machine();
    return { type: 'cancelQueued', machine: m.id, job: pick(m.waiting)?.id ?? 1 };
  }
  if (roll < 0.69) {
    const m = machine();
    return next() < 0.7
      ? { type: 'expandQueue', machine: m.id, slot: m.capacity }
      : { type: 'expandQueue', machine: m.id, slot: 1 + Math.floor(next() * 5) };
  }
  if (roll < 0.72) {
    const m = pick(s.machines.filter(m => m.job)) ?? machine(),
      jobs = [...(m.job ? [m.job] : []), ...m.waiting];
    return next() < 0.2
      ? { type: 'boostMachine', machine: m.id }
      : { type: 'boostMachine', machine: m.id, job: pick(jobs)?.id ?? 1 };
  }
  if (roll < 0.76) {
    const type = pick(catalog.machineTypes!).id,
      building = game.machineConstructionOffer(type).buildingId;
    return next() < 0.7 && building
      ? { type: 'buyMachine', machineType: type, building }
      : { type: 'buyMachine', machineType: type };
  }
  if (roll < 0.81) {
    const key = pick(Object.keys(s.inventory).filter(k => s.inventory[k] > 0)) ?? 'raw:1';
    return { type: 'sellItem', item: key, quantity: 1 + Math.floor(next() * ((s.inventory[key] ?? 0) + 1)) };
  }
  if (roll < 0.815) return { type: 'setPenSpecies', plot: pen(), species: 'layer' };
  if (roll < 0.84)
    return { type: 'buyPen', plot: pick(catalog.residentPens!).plotId ?? pick(catalog.residentPens!).cell! };
  if (roll < 0.855)
    return next() < 0.5
      ? { type: 'buyAnimal', plot: pen() }
      : { type: 'buyAnimal', plot: pen(), slot: Math.floor(next() * 5) };
  if (roll < 0.88) return { type: 'expandPen', plot: pen() };
  if (roll < 0.885) {
    const id = pen();
    return { type: 'sellAnimal', plot: id, animal: animal(id) };
  }
  if (roll < 0.92) return { type: 'feedAnimals', plot: pen() };
  if (roll < 0.93) {
    const id = pen();
    return { type: 'feedAnimals', plot: id, animal: animal(id) };
  }
  if (roll < 0.94) {
    const id = pen();
    return { type: 'boostAnimal', plot: id, animal: animal(id) };
  }
  if (roll < 0.965) return { type: 'collectAnimals', plot: pen() };
  if (roll < 0.97) return { type: 'buyCoins', pack: Math.floor(next() * 4) };
  const building = pick(FARM_LAYOUT.buildings),
    from = s.buildingLayout!.positions[building.id] ?? building.position,
    reach = next() < 0.5 ? 300 : 2500;
  return {
    type: 'moveBuilding',
    building: building.id,
    position: snapPosition({ x: from.x + (next() - 0.5) * reach, y: from.y + (next() - 0.5) * reach }),
  };
}

/** Puts a house on the next site to buy, so the purchase has to find other ground. */
function occupySite(game: FarmGame, step: number, next: () => number): FarmAction | null {
  const type = game.catalog.machineTypes![Math.floor(step / 4) % 8].id,
    offer = [
      ...game.catalog.livestock!.map(a => game.penConstructionOffer(a.key)),
      game.machineConstructionOffer(type),
    ].find(o => o.unlocked);
  if (!offer?.buildingId) return null;
  if (step % 4 === 3)
    return offer.plotId === undefined
      ? { type: 'buyMachine', machineType: type }
      : { type: 'buyPen', plot: offer.plotId };
  const houses = FARM_LAYOUT.buildings.filter(b => b.kind === 'facility'),
    house = houses[Math.floor(next() * houses.length)],
    site = FARM_LAYOUT.buildings.find(b => b.id === offer.buildingId)!.position,
    shift = (): number => (next() - 0.5) * 220;
  return {
    type: 'moveBuilding',
    building: house.id,
    position: snapPosition({ x: site.x + shift(), y: site.y + shift() }),
  };
}

export function parityFixture(catalog: FarmCatalog): { games: ParityGame[] } {
  return {
    games: STARTS.map(({ name, steps: count, occupy, ...wallet }, index) => {
      const next = random(1000 + index);
      const opening = new FarmGame(catalog).state;
      opening.coins += wallet.coins;
      opening.diamonds += wallet.diamonds;
      opening.xp += wallet.xp;
      if (occupy) for (const item of new FarmGame(catalog).items) opening.produced[item.key] = 5;
      if (wallet.coins < 0) opening.inventory = {};
      if (wallet.xp) for (const item of new FarmGame(catalog).items) opening.inventory[item.key] = 40;
      const game = new FarmGame(catalog, opening),
        start = JSON.parse(JSON.stringify(game.state)) as FarmState;
      const steps: ParityGame['steps'] = [];
      for (let i = 0; i < count; i++) {
        // Eighths of a second add up exactly in floating point, so both sides keep the same clock.
        const wait = next() < 0.4 ? 0 : Math.floor(next() ** 3 * 8 * 7200) * 125;
        game.tick(wait / 1000);
        const action = (occupy && occupySite(game, i, next)) || nextAction(game, next),
          candidate = new FarmGame(catalog, game.state),
          result = applyAction(candidate, action);
        if (!result.error) {
          candidate.validate();
          game.state = candidate.state;
        }
        steps.push([wait, action, result.error ? 'error' : '', hash(game.state)]);
      }
      return { name, start, steps, end: game.state };
    }),
  };
}
