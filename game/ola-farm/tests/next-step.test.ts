import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadFarmCatalog } from '../tools/load-farm-catalog';
import { FarmGame } from '../assets/farm/scripts/core/FarmGame';
import { feedSource } from '../assets/farm/scripts/core/FeedSource';
import { gatedUnlocks } from '../assets/farm/scripts/core/LevelUnlocks';
import { nextStep } from '../assets/farm/scripts/core/NextStep';
import { xpForLevel } from './fixtures/established-farm';

const catalog = loadFarmCatalog(),
  FEED = 'farm40:chicken-feed',
  says = (game: FarmGame) => nextStep(game, 1);

test('the hint walks a new farm from its first building to its first sale', () => {
  const game = new FarmGame(catalog);
  assert.equal(says(game), 'Vào Shop xây máy thức ăn');
  assert.equal(game.buyMachine(5).error, undefined);
  assert.equal(says(game), 'Vào Shop xây chuồng gà');
  assert.equal(game.buyPen(12).error, undefined);
  const mill = game.state.machines[0],
    recipe = feedSource(game, FEED)!.recipeId;
  assert.equal(says(game), 'Mở Máy thức ăn 1 làm thức ăn gà');
  assert.equal(game.produce(recipe, mill.id).error, undefined);
  assert.equal(says(game), 'Chạm ô đất để chọn giống', 'the feed is on its way, so the beds come next');
  game.tick(game.product(recipe)!.duration + 1);
  assert.equal(says(game), 'Chạm Máy thức ăn 1 để nhận hàng');
  assert.equal(feedSource(game, FEED)!.ready, true);
  assert.equal(game.collectAll(mill.id).error, undefined);
  assert.equal(feedSource(game, FEED)!.ready, false);
  assert.equal(says(game), 'Chạm Chuồng gà 1 để cho ăn');
  assert.equal(game.feedAnimals(12).error, undefined);
  game.tick(100_000);
  assert.equal(says(game), 'Chạm Chuồng gà 1 để nhận sản phẩm');
});

test('out of coins the hint points at the stock, never at a seed that cannot be paid', () => {
  const game = new FarmGame(catalog);
  game.state.coins = 5;
  assert.equal(says(game), 'Hết xu, vào Kho bán nông sản');
  game.state.inventory = {};
  assert.equal(game.canRescue(), true);
  assert.equal(says(game), 'Chạm ô đất để chọn giống', 'the seed strip offers the free wheat');
});

test('growing crops show their wait, and a full tray is named', () => {
  const game = new FarmGame(catalog);
  game.state.coins = 200;
  for (const plot of game.state.plots.filter(p => p.group === 'crop' && p.unlocked)) game.plant(plot.id, 1);
  assert.match(says(game), /^Cây đang lớn · còn /);
  const full = new FarmGame(catalog);
  full.state.coins = 10_000;
  full.buyMachine(5);
  const mill = full.state.machines[0],
    recipe = feedSource(full, FEED)!.recipeId;
  full.state.inventory = { 'raw:1': 100, 'farm40:corn': 100 };
  while (full.trayHasRoomForQueued(mill)) {
    assert.equal(full.produce(recipe, mill.id).error, undefined);
    full.tick(10_000);
  }
  assert.equal(says(full), 'Máy thức ăn 1 đầy khay, chạm để nhận');
});

test('the first milk opens the pig pen without a new level', () => {
  const game = new FarmGame(catalog);
  game.state.xp = xpForLevel(game, 20);
  game.state.coins = 1_000_000;
  game.buyMachine(5);
  Object.assign(game.state.produced, { [FEED]: 1, 'farm40:egg': 1 });
  const before = gatedUnlocks(game);
  assert.equal(before.has('pen:pig'), false);
  game.state.produced['raw:7'] = 1;
  const opened = [...gatedUnlocks(game)].filter(([id]) => !before.has(id)).map(([, name]) => name);
  assert.ok(opened.includes('Chuồng heo 1'), opened.join());
});
