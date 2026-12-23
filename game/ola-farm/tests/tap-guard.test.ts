import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TapGuard } from '../assets/farm/scripts/render/TapGuard';
import { REPEAT_TAP } from '../assets/farm/scripts/render/constants/TapGuard.constants';

const soon = REPEAT_TAP.milliseconds - 1;

test('a quick second tap never lands on the control that took the place of the first', () => {
  const guard = new TapGuard();
  assert.ok(guard.accept('animal-3', 100, 200, 1000));
  assert.ok(!guard.accept('boost-animal-3', 102, 199, 1000 + soon));
  assert.ok(guard.accept('boost-animal-3', 102, 199, 1000 + soon + REPEAT_TAP.milliseconds));
});

test('the same control can be pressed as fast as the player likes', () => {
  const guard = new TapGuard();
  for (let i = 0; i < 6; i++) assert.ok(guard.accept('sale-plus', 50, 50, 1000 + i * 80));
});

test('tapping on and on never reaches the row that slid under the finger', () => {
  const guard = new TapGuard();
  assert.ok(guard.accept('sell-all-wheat', 300, 400, 0));
  for (let i = 1; i <= 10; i++) assert.ok(!guard.accept('sell-all-corn', 300, 400, i * soon), `tap ${i}`);
  assert.ok(guard.accept('sell-all-corn', 300, 400, 10 * soon + REPEAT_TAP.milliseconds));
});

test('another place on the screen is another decision', () => {
  const guard = new TapGuard();
  assert.ok(guard.accept('sell-wheat', 100, 100, 0));
  assert.ok(guard.accept('sell-all-wheat', 100 + REPEAT_TAP.radius + 1, 100, 50));
});

test('the radius is in CSS pixels whatever the units of the touch', () => {
  const guard = new TapGuard(),
    unit = 720 / 320;
  assert.ok(guard.accept('collect-1', 0, 0, 0, unit));
  assert.ok(!guard.accept('boost-job-2', REPEAT_TAP.radius * unit - 1, 0, 100, unit));
  guard.reset();
  assert.ok(guard.accept('collect-1', 0, 0, 0, unit));
  assert.ok(guard.accept('boost-job-2', REPEAT_TAP.radius * unit + 1, 0, 100, unit));
});

test('a button that gave way to the map is not followed by a map tap', () => {
  const guard = new TapGuard();
  assert.ok(guard.accept('close-panel', 640, 90, 0));
  assert.ok(!guard.accept('map', 640, 90, 200));
});
