import { loadFarmCatalog } from '../tools/load-farm-catalog';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accountStorage } from '../assets/farm/scripts/core/AccountStorage';
import { SIMPLE_FARM_KEY } from '../assets/farm/scripts/core/constants/SaveKeys';
import { FarmSave } from '../assets/farm/scripts/core/FarmSave';
import { GameSession } from '../assets/farm/scripts/core/GameSession';
import type { StoragePort } from '../assets/farm/scripts/core/types/SaveTypes';

const catalog = loadFarmCatalog();
const A = '0b6a2c1e-7d4f-4a51-9e3c-2f8d1b7a6c50';
const START = 1_800_000_000_000;

function device() {
  const data = new Map<string, string>(),
    clock = { now: START };
  const storage: StoragePort = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
  const open = (account: string | null = null) =>
    new GameSession(catalog, new FarmSave(accountStorage(storage, account), catalog), () => clock.now);
  /** Time passes for every window; each one autosaves on its own frame. */
  const wait = (seconds: number, ...sessions: GameSession[]) => {
    for (let left = seconds; left > 0; left -= 2.5) {
      clock.now += Math.min(2.5, left) * 1000;
      for (const s of sessions) s.tick(2.5);
    }
  };
  return { data, storage, clock, open, wait };
}
const plant = (s: GameSession, plot: number) => s.dispatch({ type: 'plant', plot, crop: 1 }).ok;
const planted = (s: GameSession) => s.game.state.plots.filter(p => p.crop).map(p => p.id);

test('blocked storage that only ignores writes is reported as a failed save, with and without an account', () => {
  // Cocos 3.8.8 swaps a blocked localStorage for functions that warn and return undefined.
  const blocked = { getItem: () => undefined, setItem: () => undefined } as unknown as StoragePort;
  for (const account of [null, A]) {
    const s = new GameSession(catalog, new FarmSave(accountStorage(blocked, account), catalog), () => START);
    assert.equal(s.save(), false, String(account));
    assert.equal(s.storageFailed, true);
    assert.equal(plant(s, 0), false, 'nothing is played that cannot be kept');
  }
});

test('storage that stops keeping writes mid-game fails the action instead of losing it later', () => {
  const { data, storage } = device();
  let ignore = false;
  const port: StoragePort = { getItem: storage.getItem, setItem: (k, v) => void (ignore || data.set(k, v)) };
  const s = new GameSession(catalog, new FarmSave(port, catalog), () => START);
  assert.equal(plant(s, 0), true);
  ignore = true;
  assert.equal(plant(s, 1), false);
  assert.equal(s.storageFailed, true);
  ignore = false;
  assert.equal(s.retrySave(), true);
  assert.deepEqual(planted(s), [0, 1]);
});

test('the window opened last plays on; the other one stops until the player returns to it', () => {
  const { open, wait } = device();
  const one = open();
  assert.equal(one.save() && plant(one, 0), true);
  const two = open();
  assert.equal(two.save() && plant(two, 1), true);
  let told = 0;
  one.on('displaced', () => told++);
  assert.equal(plant(one, 2), false, 'the older window no longer writes');
  assert.equal(one.displaced && one.paused, true);
  wait(30, one, two);
  assert.equal(told, 1);
  assert.equal(one.save() || one.beginLayout() || one.restart(), false);
  assert.deepEqual(planted(open()), [0, 1]);
  assert.equal(one.takeOver(), true);
  assert.deepEqual(planted(one), [0, 1], 'it continues from what the other one saved');
  assert.equal(one.game.state.time, two.game.state.time);
  assert.equal(plant(one, 2), true);
  wait(5, two);
  assert.equal(two.displaced, true);
  const again = open();
  assert.deepEqual(planted(again), [0, 1, 2]);
  assert.equal(again.game.state.coins, 700 - 3 * 20, 'every seed is paid once');
});

test('a save the other window was still finishing is picked up instead of overwritten', () => {
  const { data, open } = device();
  const one = open();
  one.save();
  const two = open();
  // `one` had passed its check when `two` took over.
  two.save();
  const mine = data.get(SIMPLE_FARM_KEY + '.window')!;
  data.delete(SIMPLE_FARM_KEY + '.window');
  assert.equal(plant(one, 0), true);
  data.set(SIMPLE_FARM_KEY + '.window', mine);
  const messages: string[] = [];
  two.on('toast', m => messages.push(m));
  assert.equal(plant(two, 1), false, 'the choice was made on an older farm');
  assert.equal(messages.length, 1);
  assert.deepEqual(planted(two), [0]);
  assert.equal(two.storageFailed, false);
  assert.equal(plant(two, 1), true);
  assert.deepEqual(planted(open()), [0, 1]);
});

test('a window coming back from hidden takes over the newer farm without counting the time twice', () => {
  const { data, open, wait, clock } = device();
  const hidden = open();
  hidden.save();
  hidden.suspend();
  const visible = open();
  wait(100, visible);
  assert.equal(plant(visible, 0), true);
  visible.suspend();
  clock.now += 10_000;
  let replaced = 0;
  hidden.on('replaced', () => replaced++);
  visible.pack.settings.music = !hidden.pack.settings.music;
  data.set(SIMPLE_FARM_KEY, JSON.stringify(visible.pack));
  hidden.resume();
  assert.equal(replaced, 1);
  assert.equal(hidden.settings.music, visible.settings.music, 'settings follow the farm');
  assert.deepEqual(planted(hidden), [0]);
  assert.equal(Math.round(hidden.game.state.time - visible.game.state.time), 10);
  assert.deepEqual(planted(open()), [0]);
});

test('restart and import reach the other window when it is played again', () => {
  const { open, clock } = device();
  const one = open(),
    two = open();
  plant(one, 0);
  const text = one.exportText();
  clock.now += 300_000;
  assert.equal(one.restart(), true);
  assert.equal(two.takeOver(), true);
  assert.deepEqual(planted(two), []);
  assert.equal(two.game.state.time, one.game.state.time, 'the new farm does not inherit the old one its time');
  one.importText(text);
  assert.equal(two.save(), false);
  assert.equal(two.takeOver(), true);
  assert.deepEqual(planted(two), [0]);
});

test('retrying a failed save keeps newer progress from another window', () => {
  const { data, storage, clock, open } = device();
  let fail = false;
  const port: StoragePort = {
    getItem: storage.getItem,
    setItem: (k, v) => {
      if (fail) throw Error('quota');
      data.set(k, v);
    },
  };
  const stuck = new GameSession(catalog, new FarmSave(port, catalog), () => clock.now);
  stuck.save();
  fail = true;
  assert.equal(plant(stuck, 0), false);
  const other = open();
  assert.equal(plant(other, 1) && plant(other, 2), true);
  for (let i = 0; i < 3; i++) assert.equal(stuck.retrySave(), false);
  clock.now += 60_000;
  fail = false;
  assert.equal(stuck.retrySave(), true);
  assert.deepEqual(planted(stuck), [1, 2]);
  assert.equal(stuck.game.state.time - other.game.state.time, 60, 'the time since that save counts once');
  assert.deepEqual(planted(open()), [1, 2]);
});

test('a lost primary is restored from its backup and the backup survives the first save', () => {
  for (const account of [null, A]) {
    const { data, open } = device();
    // The device farm must not stand in for the account's own lost farm.
    const deviceFarm = open();
    assert.equal(plant(deviceFarm, 5), true);
    const s = open(account);
    assert.equal(plant(s, 0) && plant(s, 1), true);
    s.save();
    const key = SIMPLE_FARM_KEY + (account ? `@${account}` : ''),
      backup = data.get(SIMPLE_FARM_KEY + '.backup' + (account ? `@${account}` : ''));
    assert.ok(backup);
    data.delete(key);
    const again = open(account);
    assert.equal(again.restoredBackup, true);
    assert.equal(again.recovered, false);
    assert.deepEqual(planted(again), planted(s));
    assert.equal(again.save(), true);
    again.save();
    assert.deepEqual(planted(open(account)), planted(s));
    assert.equal(open(account).restoredBackup, false);
  }
});

test('an unreadable backup without a primary does not block a new farm', () => {
  const { data, open } = device();
  data.set(SIMPLE_FARM_KEY + '.backup', '{broken');
  const s = open();
  assert.equal(s.restoredBackup, false);
  assert.equal(s.recovered, false);
  assert.equal(plant(s, 0), true);
});

test('a primary that disappears during play costs neither the farm nor its backup', () => {
  const { data, open, wait } = device();
  const s = open();
  assert.equal(plant(s, 0) && plant(s, 1), true);
  data.delete(SIMPLE_FARM_KEY);
  wait(2.5, s);
  assert.equal(s.save() && s.save(), true);
  assert.deepEqual(planted(open()), [0, 1]);
  data.delete(SIMPLE_FARM_KEY);
  assert.deepEqual(planted(open()), [0, 1]);
});

test('a restored backup that cannot be written yet never replaces a farm saved meanwhile', () => {
  const { data, storage, clock, open } = device();
  const s = open();
  plant(s, 0);
  s.save();
  data.delete(SIMPLE_FARM_KEY);
  let fail = true;
  const port: StoragePort = {
    getItem: storage.getItem,
    setItem: (k, v) => {
      if (fail) throw Error('quota');
      data.set(k, v);
    },
  };
  const stuck = new GameSession(catalog, new FarmSave(port, catalog), () => clock.now);
  assert.equal(stuck.save(), false);
  const other = open();
  assert.equal(plant(other, 1), true);
  fail = false;
  assert.equal(stuck.retrySave(), true);
  assert.deepEqual(planted(stuck), [0, 1]);
});

test('storage that cannot be read opens no new farm over the old one', () => {
  const { data, storage, open } = device();
  const s = open();
  plant(s, 0);
  s.save();
  data.delete(SIMPLE_FARM_KEY);
  const before = new Map(data);
  let broken = true;
  const port: StoragePort = {
    getItem: key => {
      if (broken && key.endsWith('.backup')) throw Error('I/O');
      return storage.getItem(key);
    },
    setItem: storage.setItem,
  };
  const failed = new GameSession(catalog, new FarmSave(port, catalog), () => START);
  assert.equal(failed.recovered, true);
  broken = false;
  assert.equal(failed.save() || plant(failed, 1), false);
  assert.deepEqual(data, before);
});

test('a backup that is not kept stops the save before the primary changes', () => {
  const { data, storage } = device();
  let ignore = false;
  const port: StoragePort = {
    getItem: storage.getItem,
    setItem: (k, v) => void ((ignore && k.endsWith('.backup')) || data.set(k, v)),
  };
  const s = new GameSession(catalog, new FarmSave(port, catalog), () => START);
  plant(s, 0);
  const primary = data.get(SIMPLE_FARM_KEY);
  ignore = true;
  assert.equal(plant(s, 1), false);
  assert.equal(data.get(SIMPLE_FARM_KEY), primary);
  ignore = false;
  assert.equal(s.retrySave(), true);
  assert.deepEqual(planted(s), [0, 1]);
});

test('the device farm keeps one owner when two accounts open it together', () => {
  const B = A.replace('0b', '1c');
  const { data, open } = device();
  assert.equal(plant(open(), 0), true);
  const a = open(A),
    b = open(B);
  assert.equal(a.save(), true);
  b.save();
  assert.equal([...data].find(([k]) => k.includes('owner'))?.[1], A);
  assert.deepEqual(planted(open(A)), [0]);
  assert.deepEqual(planted(b), [], 'the second account starts its own farm');
  assert.deepEqual(planted(open(B)), []);
});

test('the farm from before the rename never outranks a backup under the current name', () => {
  for (const account of [null, A]) {
    const { data, open, wait } = device();
    const s = open(account);
    s.save();
    const suffix = account ? `@${account}` : '';
    data.set('happy-farm-cocos-simple-v1' + suffix, data.get(SIMPLE_FARM_KEY + suffix)!);
    assert.equal(plant(s, 0) && plant(s, 1) && s.save(), true);
    data.delete(SIMPLE_FARM_KEY + suffix);
    wait(2.5, s);
    assert.deepEqual(planted(open(account)), [0, 1], 'while playing');
    data.delete(SIMPLE_FARM_KEY + suffix);
    const again = open(account);
    for (let i = 0; i < 3; i++) wait(2.5, again);
    assert.deepEqual(planted(open(account)), [0, 1], 'after reopening');
  }
});

test('retrying the very first save rescues a farm another window left only as a backup', () => {
  const { data, storage, clock, open, wait } = device();
  let fail = true;
  const port: StoragePort = {
    getItem: storage.getItem,
    setItem: (k, v) => {
      if (fail && k === SIMPLE_FARM_KEY) throw Error('quota');
      data.set(k, v);
    },
  };
  const stuck = new GameSession(catalog, new FarmSave(port, catalog), () => clock.now);
  assert.equal(stuck.save(), false);
  const other = open();
  assert.equal(plant(other, 0) && plant(other, 1) && other.save(), true);
  data.delete(SIMPLE_FARM_KEY);
  fail = false;
  assert.equal(stuck.retrySave(), true);
  for (let i = 0; i < 3; i++) wait(2.5, stuck);
  assert.deepEqual(planted(open()), [0, 1]);
});

test('an account save that was dropped is not vouched for by the identical device farm', () => {
  const { data, storage, open } = device();
  assert.equal(plant(open(), 0), true);
  const port: StoragePort = {
    getItem: storage.getItem,
    setItem: (k, v) => void ((k.startsWith(SIMPLE_FARM_KEY) && !k.includes('.window')) || data.set(k, v)),
  };
  const s = new GameSession(catalog, new FarmSave(accountStorage(port, A), catalog), () => START);
  assert.equal(s.save(), false);
  assert.equal(s.storageFailed, true);
});

test('an import whose follow-up save fails says so and keeps the retry', () => {
  const { data, storage, clock } = device();
  let ignore = false;
  const port: StoragePort = {
    getItem: storage.getItem,
    setItem: (k, v) => void ((ignore && k.endsWith('.backup')) || data.set(k, v)),
  };
  const s = new GameSession(catalog, new FarmSave(port, catalog), () => clock.now);
  plant(s, 0);
  const text = s.exportText();
  s.restart();
  clock.now += 300_000;
  ignore = true;
  assert.equal(s.importText(text), false);
  assert.equal(s.storageFailed && !!s.pendingPack, true);
  ignore = false;
  assert.equal(s.retrySave(), true);
  assert.deepEqual(planted(s), [0]);
  assert.equal(s.importText(text), true);
});

test('coming back redraws once even when the clock moves between two looks', () => {
  const { storage, open, clock } = device();
  const s = new GameSession(catalog, new FarmSave(storage, catalog), () => clock.now++);
  s.save();
  s.suspend();
  assert.equal(plant(open(), 0), true);
  clock.now += 300_000;
  let replaced = 0;
  s.on('replaced', () => replaced++);
  s.resume();
  assert.equal(replaced, 1);
  assert.deepEqual(planted(s), [0]);
});

test('a farm that only vanished from storage is written again on retry, never replaced by a new one', () => {
  for (const account of [null, A]) {
    const { data, storage, clock, open, wait } = device(),
      suffix = account ? `@${account}` : '';
    const first = open(account);
    assert.equal(plant(first, 0) && plant(first, 1), true);
    data.delete(SIMPLE_FARM_KEY + '.backup' + suffix);
    clock.now += 90_000;
    let blocked = '.window';
    const port: StoragePort = {
      getItem: storage.getItem,
      setItem: (k, v) => {
        if (blocked && k.startsWith(SIMPLE_FARM_KEY + blocked)) throw Error('quota');
        data.set(k, v);
      },
    };
    const s = new GameSession(catalog, new FarmSave(accountStorage(port, account), catalog), () => clock.now);
    s.save();
    assert.equal(s.storageFailed, true);
    data.delete(SIMPLE_FARM_KEY + suffix);
    blocked = suffix || '';
    if (account) {
      assert.equal(s.retrySave(), false, 'the primary still cannot be written');
      assert.ok(s.pendingPack);
    }
    blocked = '';
    assert.equal(s.retrySave(), true);
    for (let i = 0; i < 3; i++) wait(2.5, s);
    assert.deepEqual(planted(open(account)), [0, 1], String(account));
  }
});

test('a device farm left only as a backup still goes to one account', () => {
  const B = A.replace('0b', '1c'),
    { data, storage, clock, open } = device();
  const old = open();
  assert.equal(plant(old, 0) && old.save(), true);
  data.delete(SIMPLE_FARM_KEY);
  let fail = true;
  const port: StoragePort = {
    getItem: storage.getItem,
    setItem: (k, v) => {
      if (fail) throw Error('quota');
      data.set(k, v);
    },
  };
  const a = new GameSession(catalog, new FarmSave(accountStorage(port, A), catalog), () => clock.now);
  assert.equal(a.save(), false);
  assert.deepEqual(planted(a), [0]);
  const b = open(B);
  assert.equal(plant(b, 1), true);
  fail = false;
  assert.equal(a.retrySave(), true);
  assert.deepEqual(planted(a), [], 'the first account starts its own farm');
  assert.deepEqual(planted(open(A)), []);
  assert.deepEqual(planted(open(B)), [0, 1]);
});

test('an unreadable farm from before the rename does not stop a rescued backup from being saved', () => {
  for (const account of [null, A]) {
    const { data, open } = device(),
      suffix = account ? `@${account}` : '';
    const s = open(account);
    assert.equal(plant(s, 0) && s.save(), true);
    data.delete(SIMPLE_FARM_KEY + suffix);
    data.set('happy-farm-cocos-simple-v1' + suffix, '{broken');
    const again = open(account);
    assert.equal(again.restoredBackup, true);
    assert.equal(again.save(), true);
    assert.deepEqual(planted(open(account)), [0]);
  }
});

test('a clock set back before a retry does not replay time the waiting farm already lived', () => {
  const { data, storage, clock, open } = device();
  let fail = false;
  const port: StoragePort = {
    getItem: storage.getItem,
    setItem: (k, v) => {
      if (fail) throw Error('quota');
      data.set(k, v);
    },
  };
  const s = new GameSession(catalog, new FarmSave(port, catalog), () => clock.now);
  assert.equal(plant(s, 0), true);
  s.suspend();
  assert.equal(open().save(), true);
  clock.now += 160_000;
  fail = true;
  s.resume();
  assert.equal(s.storageFailed, true);
  const lived = s.pendingPack!.free.time;
  fail = false;
  clock.now -= 150_000;
  assert.equal(s.retrySave(), true);
  clock.now += 150_000;
  s.tick(0);
  assert.ok(Math.abs(s.game.state.time - lived) < 0.01, `${s.game.state.time} vs ${lived}`);
});

const quotaOn = (storage: StoragePort, blocked: () => string): StoragePort => ({
  getItem: storage.getItem,
  setItem: (k, v) => {
    if (blocked() && k.includes(blocked())) throw Error('quota');
    storage.setItem(k, v);
  },
});

test('an older copy underneath never replaces the farm that is waiting to be saved', () => {
  const OLD = 'happy-farm-cocos-simple-v1';
  for (const account of [null, A])
    for (const older of [OLD, ...(account ? [SIMPLE_FARM_KEY] : [])]) {
      const { data, storage, clock, open } = device(),
        suffix = account ? `@${account}` : '';
      data.set(older + (older === OLD ? suffix : ''), open().exportText());
      const first = open(account);
      assert.equal(plant(first, 0) && plant(first, 1), true);
      data.delete(SIMPLE_FARM_KEY + '.backup' + suffix);
      clock.now += 90_000;
      let blocked = '.window';
      const port = quotaOn(storage, () => blocked);
      const s = new GameSession(catalog, new FarmSave(accountStorage(port, account), catalog), () => clock.now);
      s.save();
      assert.equal(s.storageFailed, true);
      data.delete(SIMPLE_FARM_KEY + suffix);
      blocked = SIMPLE_FARM_KEY + suffix;
      assert.equal(s.retrySave(), false, `${account} ${older}`);
      assert.deepEqual(planted(s), [0, 1]);
      blocked = '';
      assert.equal(s.retrySave() && s.save() && s.save(), true);
      assert.deepEqual(planted(open(account)), [0, 1]);
    }
});

test('losing the device farm to another account never costs an account its own farm', () => {
  const B = A.replace('0b', '1c'),
    { data, storage, clock, open } = device();
  const own = open();
  assert.equal(plant(own, 0) && own.save(), true);
  const text = data.get(SIMPLE_FARM_KEY)!;
  data.clear();
  data.set(`${SIMPLE_FARM_KEY}.backup@${A}`, text);
  clock.now += 90_000;
  let blocked = 'owner';
  const port = quotaOn(storage, () => blocked);
  const a = new GameSession(catalog, new FarmSave(accountStorage(port, A), catalog), () => clock.now);
  a.save();
  assert.equal(a.storageFailed, true);
  assert.equal(open(B).save(), true);
  data.delete(`${SIMPLE_FARM_KEY}.backup@${A}`);
  blocked = `${SIMPLE_FARM_KEY}@${A}`;
  assert.equal(a.retrySave(), false);
  blocked = '';
  assert.equal(a.retrySave(), true);
  assert.deepEqual(planted(open(A)), [0]);
});

test('an unreadable backup of its own does not let an account keep a device farm that went to another one', () => {
  const B = A.replace('0b', '1c'),
    { data, storage, clock, open } = device();
  const old = open();
  assert.equal(plant(old, 0) && old.save(), true);
  data.set('happy-farm-cocos-simple-v1', data.get(SIMPLE_FARM_KEY)!);
  data.delete(SIMPLE_FARM_KEY);
  data.delete(SIMPLE_FARM_KEY + '.backup');
  data.set(`${SIMPLE_FARM_KEY}.backup@${A}`, '{broken');
  let blocked = 'owner';
  const port = quotaOn(storage, () => blocked);
  const a = new GameSession(catalog, new FarmSave(accountStorage(port, A), catalog), () => clock.now);
  a.save();
  assert.deepEqual(planted(a), [0]);
  assert.equal(plant(open(B), 1), true);
  blocked = '';
  a.retrySave();
  a.save();
  assert.deepEqual(planted(open(A)), []);
  assert.deepEqual(planted(open(B)), [0, 1]);
});

test('an import ticket is void once another window had the farm, and only then', () => {
  const { storage, clock, open } = device();
  let blocked = '.window';
  const port = quotaOn(storage, () => blocked);
  const stuck = new GameSession(catalog, new FarmSave(port, catalog), () => clock.now);
  stuck.save();
  const early = stuck.saver.ticket();
  assert.equal(stuck.saver.stillAt(early), true, 'a window that cannot save may import');
  const a = open();
  a.save();
  assert.equal(stuck.saver.stillAt(early), false);
  const ticket = a.saver.ticket();
  a.suspend();
  clock.now += 60_000;
  a.resume();
  assert.equal(a.saver.stillAt(ticket), true, 'the file picker hiding the game is not another window');
  a.suspend();
  assert.equal(plant(open(), 0), true);
  a.resume();
  assert.deepEqual(planted(a), [0]);
  assert.equal(a.saver.stillAt(ticket), false, 'it came back with a newer farm');
});

test('an import ticket is void when the holder it was drawn under went on saving', () => {
  for (const account of [null, A]) {
    const { storage, clock, open } = device();
    let blocked = '.window';
    const port = quotaOn(storage, () => blocked);
    const stuck = new GameSession(catalog, new FarmSave(accountStorage(port, account), catalog), () => clock.now);
    assert.equal(stuck.save(), false);
    blocked = '';
    const other = open(account);
    assert.equal(other.save(), true);
    const ticket = stuck.saver.ticket();
    assert.equal(stuck.saver.stillAt(ticket), true, 'nothing was saved since');
    assert.equal(plant(other, 0), true);
    assert.equal(stuck.saver.stillAt(ticket), false, String(account));
    assert.equal(stuck.retrySave(), true);
    assert.deepEqual(planted(stuck), [0]);
    assert.equal(stuck.saver.stillAt(stuck.saver.ticket()), true, 'it holds the farm itself again');
  }
});

test('an account that loses the device farm goes on with its own farm from before the rename', () => {
  const B = A.replace('0b', '1c');
  for (const source of [SIMPLE_FARM_KEY, SIMPLE_FARM_KEY + '.backup']) {
    const { data, storage, clock, open } = device(),
      own = new GameSession(catalog, new FarmSave(device().storage, catalog), () => START),
      shared = new GameSession(catalog, new FarmSave(device().storage, catalog), () => START);
    assert.equal(plant(own, 4) && plant(shared, 5), true);
    data.set(`happy-farm-cocos-simple-v1@${A}`, own.exportText());
    data.set(source, shared.exportText());
    let blocked = 'owner';
    const port = quotaOn(storage, () => blocked);
    const a = new GameSession(catalog, new FarmSave(accountStorage(port, A), catalog), () => clock.now);
    clock.now += 90_000;
    a.save();
    assert.equal(a.storageFailed, true);
    assert.deepEqual(planted(a), [5]);
    assert.equal(plant(open(B), 2), true);
    blocked = '';
    assert.equal(a.retrySave(), true);
    assert.deepEqual(planted(a), [4], source);
    assert.equal(a.save() && a.save(), true);
    assert.deepEqual(planted(open(A)), [4]);
    assert.deepEqual(planted(open(B)), [2, 5]);
  }
});
