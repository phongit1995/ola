import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadFarmCatalog } from '../tools/load-farm-catalog';
import { FarmGame } from '../assets/farm/scripts/core/FarmGame';
import { levelUnlocks } from '../assets/farm/scripts/core/LevelUnlocks';
import { xpForLevel } from './fixtures/established-farm';

const catalog = loadFarmCatalog();
const at = (level: number): FarmGame => {
  const game = new FarmGame(catalog);
  game.state.xp = xpForLevel(game, level);
  return game;
};

test('a level-up names exactly what it opened', () => {
  assert.deepEqual(levelUnlocks(at(2), 1, 2), ['Ô đất #7']);
  const four = levelUnlocks(at(4), 3, 4);
  assert.ok(four.includes('Bắp cải'), four.join());
  assert.ok(!four.includes('Lúa mì') && !four.includes('Ô đất #7'), 'earlier levels are not repeated');
});

test('things still blocked by something other than the level are not promised', () => {
  const names = (game: FarmGame) => levelUnlocks(game, 9, 10);
  const without = at(10);
  assert.ok(!names(without).some(name => name.startsWith('Chuồng bò')), 'pens need the feed mill first');
  const machine = catalog.machineTypes!.find(type => type.id === 5)!;
  const mill = at(10);
  mill.state.coins = 1_000_000;
  assert.equal(mill.buyMachine(machine.id).error, undefined);
  const recipe = catalog.products.find(r => (r.requiredLevel ?? 1) === 10);
  if (recipe) assert.equal(names(without).includes(recipe.name), false, 'a recipe needs its machine');
});

test('the next slot of what the farm already has is named', () => {
  const game = at(3);
  game.state.coins = 10_000;
  assert.equal(game.buyMachine(5).error, undefined);
  assert.equal(game.buyPen(12).error, undefined);
  assert.ok(levelUnlocks(game, 2, 3).includes('thêm ô ' + game.penName(12)));
  game.state.xp = xpForLevel(game, 5);
  assert.ok(levelUnlocks(game, 4, 5).includes('thêm ô ' + game.machineName(game.state.machines[0])));
});

test('a queue slot is bought only when it is the one the player saw', () => {
  const game = at(20);
  game.state.coins = 10_000;
  assert.equal(game.buyMachine(5).error, undefined);
  const mill = game.state.machines[0],
    coins = game.state.coins;
  assert.equal(game.expandQueue(mill.id, 1).error, undefined);
  const paid = game.state.coins;
  assert.ok(paid < coins);
  assert.ok(game.expandQueue(mill.id, 1).error, 'the same tap again must not buy the next slot');
  assert.equal(game.state.coins, paid);
  assert.equal(mill.capacity, 2);
  assert.equal(game.expandQueue(mill.id, 2).error, undefined);
});

test('every level up to the last one opens something, and the last one is the highest level', () => {
  const { economy } = catalog,
    opened = new Map<number, string[]>();
  const open = (level: number, name: string): void => {
    opened.set(level, [...(opened.get(level) ?? []), name]);
  };
  for (const crop of Object.values(economy!.crops)) open(crop.requiredLevel, crop.name);
  for (const recipe of Object.values(economy!.recipes)) open(recipe.requiredLevel, recipe.name);
  for (const field of Object.values(economy!.fields)) open(field.requiredLevel, field.name);
  for (const pen of Object.values(economy!.pens)) open(pen.requiredLevel, pen.name);
  for (const machine of Object.values(economy!.machines)) {
    machine.sites.forEach(site => open(site.requiredLevel, machine.name));
    // A slot asked for before its first building exists opens together with that building.
    for (const slot of machine.queueSlots) open(Math.max(slot.requiredLevel, machine.sites[0].requiredLevel), 'slot');
  }
  const firstPen = (species: string): number =>
    Math.min(...catalog.residentPens!.filter(p => p.species === species).map(p => p.requiredLevel ?? 1));
  for (const [species, animal] of Object.entries(economy!.animals))
    for (const slot of animal.slots) open(Math.max(slot.requiredLevel, firstPen(species)), 'slot');
  const { maxLevel } = economy!.experience.curve;
  assert.equal(Math.max(...opened.keys()), maxLevel);
  for (let level = 1; level <= maxLevel; level++) assert.ok(opened.has(level), `level ${level} opens nothing`);
});
