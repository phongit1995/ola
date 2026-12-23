import { loadFarmCatalog } from '../tools/load-farm-catalog';
import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { onlineStorage, pendingStore } from '../assets/farm/scripts/core/AccountStorage';
import { FarmGame } from '../assets/farm/scripts/core/FarmGame';
import { applyAction } from '../assets/farm/scripts/core/FarmActions';
import { MAX_ACTIONS, TIME_FIELDS } from '../assets/farm/scripts/core/constants/OnlineDefaults';
import { FarmSync, leansOnOthers } from '../assets/farm/scripts/core/online/FarmSync';
import { OnlineSession } from '../assets/farm/scripts/core/online/OnlineSession';
import { ServerClock } from '../assets/farm/scripts/core/online/ServerClock';
import type { FarmAction } from '../assets/farm/scripts/core/types/ActionTypes';
import type {
  CommandReply,
  FarmCommand,
  FarmReply,
  FarmTransport,
  KenOrder,
} from '../assets/farm/scripts/core/types/OnlineTypes';

const catalog = loadFarmCatalog();
const VERSION = 'v1';
const LATENCY = 40;
const plant = (plot: number, crop = 1): FarmAction => ({ type: 'plant', plot, crop });

/** Milliseconds since the page opened, and the server's own clock. */
let elapsed = 0;
const EPOCH_MS = 1_800_000_000_000;
const serverNow = () => EPOCH_MS + elapsed;
let ids = 0;
const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise(resolve => setImmediate(resolve));
};
/** Lets time pass for the timers, the requests and the server together. */
async function run(ms: number) {
  await flush();
  for (let left = ms; left > 0; left -= 20) {
    elapsed += 20;
    mock.timers.tick(20);
    await flush();
  }
}
const later = (ms: number) => new Promise<void>(resolve => void setTimeout(resolve, ms));

/** The same answers as server/internal/modules/ola-farm, on the same rules. */
class FakeServer {
  game = new FarmGame(catalog);
  settledAt = serverNow();
  epoch = 1;
  revision = 1;
  ken = 50_000;
  exchangeEnabled = true;
  version = VERSION;
  code = '';
  status = 0;
  refuse = false;
  applied = 0;
  done = new Map<string, { body: string; reply: Omit<CommandReply, 'snapshot'> }>();
  orders = new Map<string, KenOrder>();
  cancelled = new Set<string>();
  requests: string[] = [];

  private settle() {
    this.game.tick((serverNow() - this.settledAt) / 1000);
    this.settledAt = serverNow();
  }
  snapshot() {
    this.settle();
    return {
      epoch: this.epoch,
      revision: this.revision,
      serverTime: this.settledAt,
      state: JSON.parse(JSON.stringify(this.game.state)),
    };
  }
  /** Another device of the same player. */
  play(action: FarmAction) {
    this.settle();
    const { error } = applyAction(this.game, action);
    assert.equal(error, undefined);
    this.revision++;
  }
  handle(path: string, body: any): FarmReply<any> {
    this.requests.push(path);
    if (this.code || this.status) return { ok: false, status: this.status || 403, code: this.code };
    if (path === '/open')
      return { ok: true, data: { snapshot: this.snapshot(), kenExchangeEnabled: this.exchangeEnabled } };
    assert.equal(body.catalogVersion, this.version);
    if (path.startsWith('/exchanges/')) {
      const id = path.split('/')[2],
        completed = this.orders.has(id);
      if (!completed) this.cancelled.add(id);
      return { ok: true, data: { completed, snapshot: this.snapshot() } };
    }
    if (path === '/exchanges') {
      if (this.cancelled.has(body.orderId)) return { ok: false, status: 409, code: 'FARM_EXCHANGE_CANCELLED' };
      if (!this.orders.has(body.orderId)) {
        if (body.ken > this.ken) return { ok: false, status: 400, code: 'FARM_EXCHANGE_INSUFFICIENT_KEN' };
        this.ken -= body.ken;
        this.settle();
        this.game.state.diamonds += body.diamonds;
        this.revision++;
        this.orders.set(body.orderId, { orderId: body.orderId, diamonds: body.diamonds, ken: body.ken });
      }
      return { ok: true, data: { ...body, kenAfter: this.ken, snapshot: this.snapshot() } };
    }
    const command = body as FarmCommand,
      text = JSON.stringify(body),
      known = this.done.get(command.commandId);
    if (known) {
      assert.equal(known.body, text, 'a repeated command is the same command');
      return { ok: true, data: { ...known.reply, snapshot: this.snapshot() } };
    }
    if (command.epoch !== this.epoch || command.revision !== this.revision)
      return { ok: true, data: { status: 'stale', applied: 0, snapshot: this.snapshot() } };
    this.settle();
    const reply: Omit<CommandReply, 'snapshot'> = { status: 'ok', applied: 0 };
    if (path === '/restart') {
      const { diamonds } = this.game.state;
      this.game = new FarmGame(catalog);
      this.game.state.diamonds = diamonds;
      this.epoch++;
      reply.applied = 1;
    } else {
      assert.ok(command.actions.length >= 1 && command.actions.length <= MAX_ACTIONS);
      for (const action of command.actions) {
        const next = new FarmGame(catalog, this.game.state);
        if (this.refuse || applyAction(next, action).error) {
          reply.status = 'rejected';
          break;
        }
        this.game = next;
        this.applied++;
        reply.applied++;
      }
    }
    if (reply.applied) this.revision++;
    this.done.set(command.commandId, { body: text, reply });
    return { ok: true, data: { ...reply, snapshot: this.snapshot() } };
  }
}

/** Carries requests to the server; `lose` drops the request or its answer. */
class Wire implements FarmTransport {
  /** `late`: the request reaches the server only when `late` is played. */
  lose: 'request' | 'answer' | 'late' | null = null;
  late: (() => unknown)[] = [];
  open = 0;
  constructor(readonly server: FakeServer) {}
  async call<T>(path: string, body?: unknown): Promise<FarmReply<T>> {
    assert.equal(++this.open, 1, 'one request at a time');
    const sent = JSON.parse(JSON.stringify(body ?? null));
    try {
      await later(LATENCY);
      if (this.lose === 'request') throw Error('offline');
      if (this.lose === 'late') {
        this.late.push(() => this.server.handle(path, sent));
        throw Error('offline');
      }
      const reply = JSON.parse(JSON.stringify(this.server.handle(path, sent)));
      const lost = this.lose === 'answer';
      await later(LATENCY);
      if (lost) throw Error('offline');
      return reply;
    } finally {
      this.open--;
    }
  }
}

const ACCOUNT = '0b6a2c1e-7d4f-4a51-9e3c-2f8d1b7a6c50';
function device() {
  const data = new Map<string, string>(),
    base = {
      get length() {
        return data.size;
      },
      key: (i: number) => [...data.keys()][i] ?? null,
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    };
  return { base, storage: onlineStorage(base, ACCOUNT), pending: pendingStore(base, ACCOUNT) };
}
type Device = ReturnType<typeof device>;
const kept = (on: Device) => on.pending.visits().map(visit => JSON.parse(on.pending.read(visit)!));

async function visit(server: FakeServer, on = device(), wire = new Wire(server)) {
  const clock = new ServerClock(() => elapsed),
    sync = new FarmSync({
      clock,
      transport: wire,
      catalogVersion: server.version,
      store: on.pending,
      newId: () => `id-${++ids}`,
    });
  const opened = sync.open();
  opened.catch(() => {});
  await run(1000);
  const issue = await opened;
  if (issue) return { issue, sync, wire, on, session: null as never, toasts: [] as string[], events: [] as string[] };
  const session = new OnlineSession(catalog, sync, clock, on.storage),
    toasts: string[] = [],
    events: string[] = [];
  session.on('toast', m => toasts.push(m));
  session.on('replaced', () => events.push('replaced'));
  session.on('connection', i => events.push(`connection:${i}`));
  return { issue, sync, wire, on, session, toasts, events };
}
const withoutTimes = (state: unknown) =>
  JSON.parse(JSON.stringify(state, (key, value) => (TIME_FIELDS.includes(key) && key !== '' ? 0 : value)));
const same = (session: OnlineSession, server: FakeServer) =>
  assert.deepEqual(withoutTimes(session.game.state), withoutTimes(server.snapshot().state));

const warn = console.warn;
beforeEach(() => {
  elapsed = 0;
  mock.timers.enable({ apis: ['setTimeout'] });
  console.warn = () => {};
});
afterEach(() => {
  mock.timers.reset();
  console.warn = warn;
});

test('an action shows at once and the confirmed farm slides in without redrawing what is open', async () => {
  const server = new FakeServer(),
    { session, toasts, events, on } = await visit(server);
  assert.ok(session.online);
  assert.equal(session.dispatch(plant(0)).ok, true);
  const shown = session.game,
    local = shown.state.plots[0].started;
  await run(300);
  assert.equal(session.game, shown, 'an open window keeps the farm it was drawn from');
  assert.ok(shown.state.plots[0].started > local, 'with the start time of the server');
  assert.deepEqual([toasts, events], [[], []]);
  assert.deepEqual(kept(on), []);
  same(session, server);
});

test('quick taps share requests and arrive in order', async () => {
  const server = new FakeServer(),
    { session } = await visit(server);
  for (let plot = 0; plot < 3; plot++) {
    session.dispatch(plant(plot));
    session.dispatch({ type: 'cancel', plot });
    session.dispatch(plant(plot));
  }
  await run(1500);
  assert.equal(server.applied, 9);
  assert.ok(server.requests.filter(p => p === '/actions').length <= 2);
  same(session, server);
});

for (const lose of ['request', 'answer'] as const)
  test(`a lost ${lose} is repeated and counts once`, async () => {
    const server = new FakeServer(),
      { session, wire, events, toasts } = await visit(server);
    wire.lose = lose;
    session.dispatch(plant(0));
    await run(600);
    session.dispatch(plant(1));
    await run(2500);
    assert.deepEqual(events, ['connection:lost']);
    assert.equal(session.canAct, false);
    assert.equal(session.dispatch(plant(2)).result.error, session.blockedMessage);
    assert.equal(session.blockedMessage, 'Mất kết nối');
    wire.lose = null;
    session.retry();
    assert.equal(session.online.checking, true, 'the notice shows the wait');
    await run(1500);
    // Said once more when the player asks again, so the notice can show that it is trying.
    assert.deepEqual(events, ['connection:lost', 'connection:lost', 'connection:null']);
    assert.equal(session.online.checking, false);
    assert.deepEqual(toasts, []);
    assert.equal(server.applied, 2);
    assert.equal(session.canAct, true);
    same(session, server);
  });

test('a farm played on another device wins over the actions still waiting here', async () => {
  const server = new FakeServer(),
    { session, toasts, events } = await visit(server);
  server.play(plant(0, 1));
  session.dispatch(plant(1));
  await run(300);
  assert.equal(server.applied, 0);
  assert.match(toasts[0], /thiết bị khác/);
  assert.deepEqual(events, ['replaced']);
  same(session, server);
  session.dispatch(plant(1));
  await run(600);
  same(session, server);
  assert.equal(server.applied, 1);
});

test('coming back to the page reads the farm again', async () => {
  const server = new FakeServer(),
    { session, toasts } = await visit(server);
  session.suspend();
  await run(500);
  server.play(plant(0, 1));
  session.resume();
  await run(1000);
  assert.match(toasts[0], /thiết bị khác/);
  same(session, server);
});

test('an action the server refuses is taken back', async () => {
  const server = new FakeServer(),
    { session, toasts } = await visit(server),
    coins = session.game.state.coins;
  server.refuse = true;
  session.dispatch(plant(0));
  session.dispatch(plant(1));
  assert.ok(session.game.state.coins < coins);
  await run(1500);
  assert.equal(session.game.state.coins, coins);
  assert.equal(toasts.length, 2);
  same(session, server);
});

test('leaving sends what waits, and an unanswered action is delivered once on the next visit', async () => {
  const server = new FakeServer(),
    first = await visit(server);
  first.session.dispatch(plant(0));
  first.session.suspend();
  await run(100);
  assert.equal(server.applied, 1, 'without waiting for the usual gap');

  first.session.resume();
  await run(1000);
  first.wire.lose = 'answer';
  first.session.dispatch(plant(1));
  first.session.dispatch(plant(2));
  await run(60);
  first.session.dispatch({ type: 'cancel', plot: 0 });
  first.session.close();
  await run(200);
  const second = await visit(server, first.on);
  assert.equal(server.applied, 4);
  assert.equal(second.session.game.state.plots[0].crop, null);
  same(second.session, server);
  assert.deepEqual(kept(first.on), []);
});

test('actions left behind are dropped when the farm was played elsewhere since', async () => {
  const server = new FakeServer(),
    first = await visit(server);
  first.wire.lose = 'request';
  first.session.dispatch(plant(0));
  await run(100);
  first.session.dispatch(plant(1));
  first.session.close();
  server.play(plant(2, 1));
  const second = await visit(server, first.on);
  assert.equal(server.applied, 0);
  same(second.session, server);
});

test('left-behind actions survive a visit that never reached the server', async () => {
  const server = new FakeServer(),
    first = await visit(server);
  first.wire.lose = 'request';
  first.session.dispatch(plant(0));
  await run(100);
  first.session.close();
  const offline = new Wire(server);
  offline.lose = 'request';
  await assert.rejects(visit(server, first.on, offline));
  const third = await visit(server, first.on);
  assert.equal(server.applied, 1);
  same(third.session, server);
});

test('maintenance, a blocked account, a new build and an ended sign-in stop the game until the player acts', async () => {
  for (const [code, status, issue] of [
    ['FARM_DISABLED', 403, 'disabled'],
    ['FARM_BLOCKED', 403, 'blocked'],
    ['FARM_CATALOG_MISMATCH', 409, 'outdated'],
    ['', 401, 'signedOut'],
  ] as const) {
    const server = new FakeServer(),
      { session, events } = await visit(server);
    Object.assign(server, { code, status });
    session.dispatch(plant(0));
    await run(3000);
    assert.deepEqual(events, [`connection:${issue}`]);
    assert.equal(session.canAct, false);
    assert.equal(server.requests.length, 2, 'no more requests');
    assert.equal((await visit(server)).issue, issue);
    // Still refused: the notice stays and the farm stays stopped while the server is asked.
    session.retry();
    assert.equal(session.online.checking, true);
    assert.equal(session.canAct, false, 'no playing while the answer is on its way');
    await run(1500);
    assert.equal(session.issue, issue);
    assert.equal(session.online.checking, false);
    assert.equal(session.canAct, false);
    Object.assign(server, { code: '', status: 0 });
    session.retry();
    await run(1500);
    assert.equal(session.canAct, true);
    assert.equal(server.applied, 1, 'the action was kept');
    same(session, server);
    session.close();
  }
});

test('a request the server cannot read does not loop', async () => {
  const server = new FakeServer(),
    { session } = await visit(server);
  Object.assign(server, { status: 400, code: 'BAD' });
  session.dispatch(plant(0));
  await run(100);
  Object.assign(server, { status: 0, code: '' });
  await run(2000);
  assert.equal(server.applied, 0);
  assert.equal(server.requests.length, 3);
  same(session, server);
});

test('KEN buys diamonds once, however often the answer is lost', async () => {
  const server = new FakeServer(),
    { session, wire, toasts } = await visit(server),
    gems = session.game.state.diamonds;
  wire.lose = 'answer';
  assert.equal(session.buyDiamonds(10), true);
  assert.equal(session.buyDiamonds(10), false, 'one at a time');
  assert.equal(session.arriving, 10);
  await run(8000);
  assert.ok(server.requests.filter(p => p === '/exchanges').length > 2);
  wire.lose = null;
  await run(12_000);
  assert.equal(server.ken, 40_000);
  assert.equal(server.orders.size, 1);
  assert.equal(session.arriving, 0);
  assert.equal(session.game.state.diamonds, gems + 10);
  assert.deepEqual(toasts, ['Đã nhận 10 kim cương.']);
  same(session, server);
  assert.equal(session.buyDiamonds(99), true);
  await run(1500);
  assert.equal(toasts[1], 'Không đủ KEN để chuyển.');
  assert.equal(server.ken, 40_000);
});

test('an exchange that never arrived is closed on the next visit and can never charge later', async () => {
  const server = new FakeServer(),
    first = await visit(server);
  first.wire.lose = 'late';
  first.session.buyDiamonds(10);
  await run(100);
  first.session.close();
  const second = await visit(server, first.on);
  assert.equal(second.session.received, 0);
  for (const arrive of first.wire.late) arrive();
  await run(2000);
  assert.equal(server.ken, 50_000);
  assert.equal(second.session.arriving, 0);
  assert.deepEqual(kept(first.on), []);
  same(second.session, server);
});

test('an exchange paid while the game was closed is reported on the next visit', async () => {
  const server = new FakeServer(),
    first = await visit(server);
  first.wire.lose = 'answer';
  first.session.buyDiamonds(10);
  await run(150);
  first.session.close();
  const second = await visit(server, first.on);
  assert.equal(second.session.received, 10);
  assert.equal(server.ken, 40_000);
  same(second.session, server);
});

test('actions after an exchange whose answer was lost are delivered on the next visit', async () => {
  for (const lose of ['answer', 'late'] as const) {
    const server = new FakeServer(),
      first = await visit(server);
    first.wire.lose = lose;
    first.session.buyDiamonds(10);
    await run(60);
    first.session.dispatch(plant(0));
    await run(100);
    first.session.close();
    const second = await visit(server, first.on);
    assert.equal(server.applied, 1, lose);
    assert.equal(second.session.received, lose === 'answer' ? 10 : 0);
    same(second.session, server);
    second.session.close();
  }
});

test('an exchange told to have failed can never charge afterwards', async () => {
  const server = new FakeServer(),
    { session, wire, toasts } = await visit(server);
  server.ken = 0;
  wire.lose = 'late';
  session.buyDiamonds(10);
  await run(60);
  wire.lose = null;
  await run(3000);
  assert.deepEqual(toasts, ['Không đủ KEN để chuyển.']);
  server.ken = 50_000;
  for (const arrive of wire.late) arrive();
  assert.equal(server.ken, 50_000);
  assert.equal(session.arriving, 0);
  same(session, server);
});

test('taking over work needs no extra room on a full device', async () => {
  const server = new FakeServer(),
    first = await visit(server),
    write = first.on.base.setItem;
  first.wire.lose = 'request';
  first.session.dispatch(plant(0));
  await run(100);
  first.session.close();
  first.on.base.setItem = (key, value) => {
    if (first.on.base.length) throw Error('full');
    write(key, value);
  };
  const next = new Wire(server),
    call = next.call.bind(next);
  next.call = ((path: string, body: unknown) => {
    if (path === '/actions') next.lose = 'request';
    return call(path, body);
  }) as typeof next.call;
  await assert.rejects(visit(server, first.on, next));
  assert.equal(kept(first.on).length, 1);
  await visit(server, first.on);
  assert.equal(server.applied, 1);
});

test('two windows opening together share out the work once', async () => {
  const server = new FakeServer(),
    first = await visit(server);
  first.wire.lose = 'answer';
  first.session.dispatch(plant(0));
  await run(100);
  first.session.close();
  const [a, b] = await Promise.all([visit(server, first.on), visit(server, first.on)]);
  assert.ok(a.session && b.session);
  assert.equal(server.applied, 1);
  assert.ok(server.requests.length < 12, `${server.requests.length} requests`);
  assert.deepEqual(kept(first.on), []);
  same(a.session, server);
  same(b.session, server);
});

test('an outdated build leaves the work of the current one alone', async () => {
  const server = new FakeServer(),
    first = await visit(server);
  first.wire.lose = 'request';
  first.session.dispatch(plant(0));
  await run(100);
  first.session.close();
  Object.assign(server, { code: 'FARM_CATALOG_MISMATCH', status: 409, version: 'v0' });
  assert.equal((await visit(server, first.on)).issue, 'outdated');
  Object.assign(server, { code: '', status: 0, version: VERSION });
  await visit(server, first.on);
  assert.equal(server.applied, 1);
});

test('a boost is not spent on another crop than the one it was chosen for', async () => {
  const server = new FakeServer(),
    { session, sync } = await visit(server);
  sync.push({ type: 'harvest', plot: 0 });
  session.dispatch(plant(0));
  session.dispatch({ type: 'boost', plot: 0 });
  const gems = server.game.state.diamonds;
  await run(1500);
  assert.equal(server.game.state.diamonds, gems);
  assert.equal(server.game.state.plots[0].crop, 1);
  same(session, server);
});

test('an exchange with an unknown result is settled before newer actions', async () => {
  const server = new FakeServer(),
    { session, wire, toasts } = await visit(server);
  wire.lose = 'answer';
  session.buyDiamonds(10);
  await run(60);
  session.dispatch(plant(0));
  await run(200);
  wire.lose = null;
  await run(4000);
  assert.deepEqual(toasts, ['Đã nhận 10 kim cương.']);
  assert.equal(server.applied, 1, 'the diamonds do not look like another device');
  same(session, server);
});

test('actions chosen in another build are given up, but the exchange is still settled', async () => {
  const server = new FakeServer(),
    first = await visit(server);
  first.wire.lose = 'answer';
  first.session.buyDiamonds(10);
  await run(60);
  first.session.dispatch(plant(0));
  first.session.close();
  await run(200);
  server.version = 'v2';
  const second = await visit(server, first.on);
  assert.equal(server.applied, 0);
  assert.equal(second.session.received, 10);
  assert.deepEqual(kept(first.on), []);
  same(second.session, server);
});

test('a second window neither clears nor loses the work of the first', async () => {
  const server = new FakeServer(),
    first = await visit(server),
    idle = await visit(server, first.on);
  first.wire.lose = 'request';
  first.session.dispatch(plant(0));
  await run(100);
  first.session.close();
  idle.session.suspend();
  idle.session.resume();
  await run(1000);
  idle.wire.lose = 'request';
  idle.session.dispatch(plant(1));
  await run(100);
  idle.session.close();
  assert.equal(kept(first.on).length, 2);
  const third = await visit(server, first.on);
  assert.equal(server.applied, 1, 'the second was chosen before the first arrived');
  assert.deepEqual(kept(first.on), []);
  same(third.session, server);
});

test('work left by an earlier visit survives a second try to open', async () => {
  const server = new FakeServer(),
    first = await visit(server),
    other = await visit(server, first.on);
  for (const [plot, { wire, session }] of [first, other].entries()) {
    wire.lose = 'request';
    session.dispatch(plant(plot));
    await run(100);
    session.close();
  }
  Object.assign(server, { code: 'FARM_DISABLED', status: 403 });
  const { sync } = await visit(server, first.on);
  Object.assign(server, { code: '', status: 0 });
  const again = sync.open();
  await run(1000);
  assert.equal(await again, null);
  assert.equal(server.applied, 1);
  assert.equal(server.game.state.plots[0].crop, 1);
});

test('nothing chosen in another build is sent, and the farm goes on from where it is', async () => {
  const server = new FakeServer(),
    first = await visit(server),
    other = await visit(server, first.on);
  for (const { wire, session } of [first, other]) {
    wire.lose = 'request';
    session.dispatch(plant(0));
    await run(100);
    session.close();
  }
  server.version = 'v2';
  const second = await visit(server, first.on);
  assert.equal(server.applied, 0);
  assert.deepEqual(kept(first.on), []);
  second.session.close();

  const work = { catalogVersion: 'v1', epoch: 1, revision: 1, command: null, queue: [plant(1)], order: null };
  for (const id of ['a', 'b']) first.on.pending.write(id, JSON.stringify(work));
  server.play(plant(2));
  const third = await visit(server, first.on);
  third.session.dispatch(plant(0));
  await run(1000);
  assert.equal(server.applied, 1);
  assert.deepEqual(third.toasts, []);
  same(third.session, server);
});

test('a device that cannot write still opens the farm', async () => {
  const server = new FakeServer(),
    first = await visit(server);
  first.wire.lose = 'request';
  first.session.dispatch(plant(0));
  await run(100);
  first.session.close();
  first.on.base.setItem = () => {
    throw Error('full');
  };
  const { session } = await visit(server, first.on);
  assert.equal(session.dispatch(plant(1)).ok, true);
  await run(1000);
  same(session, server);
});

test('one refused action leaves the others, except those that name a job by number', async () => {
  const server = new FakeServer();
  Object.assign(server.game.state, { coins: 5000, diamonds: 1000 });
  Object.assign(server.game.state.inventory, { 'raw:1': 50, 'farm40:corn': 50 });
  server.play({ type: 'buyMachine', machineType: 5 });
  const machine = server.game.state.machines[0].id;
  server.game.state.machines[0].capacity = 2;
  const { session, sync, toasts } = await visit(server);
  sync.push({ type: 'plant', plot: 99, crop: 1 });
  assert.ok(session.dispatch({ type: 'produce', recipe: 24, machine }).ok);
  assert.ok(session.dispatch({ type: 'produce', recipe: 24, machine }).ok);
  const job = session.game.state.machines[0].waiting[0].id;
  assert.ok(session.dispatch({ type: 'cancelQueued', machine, job }).ok);
  session.dispatch(plant(1));
  await run(1500);
  assert.equal(server.applied, 3);
  assert.equal(server.game.state.machines[0].waiting.length, 1);
  assert.equal(server.game.state.plots[1].crop, 1);
  assert.equal(toasts.length, 1);
  same(session, server);
});

test('a closed exchange sends nothing', async () => {
  const server = new FakeServer();
  server.exchangeEnabled = false;
  const { session } = await visit(server);
  assert.equal(session.exchangeOpen, false);
  assert.equal(session.buyDiamonds(10), false);
});

test('starting over waits for the server and keeps the diamonds', async () => {
  const server = new FakeServer(),
    { session, events } = await visit(server);
  server.game.state.diamonds = 77;
  session.dispatch(plant(0));
  const done = session.restart();
  assert.equal(session.canAct, false);
  assert.equal(session.dispatch(plant(1)).ok, false);
  await run(1500);
  assert.equal(await done, true);
  assert.equal(session.canAct, true);
  assert.ok(events.includes('replaced'));
  assert.equal(session.game.state.diamonds, 77);
  assert.equal(session.game.state.plots[0].crop, null);
  same(session, server);
});

test('starting over is given up when another device played, but never loses what was done here', async () => {
  const server = new FakeServer(),
    { session, toasts, wire } = await visit(server);
  session.dispatch(plant(1));
  const done = session.restart();
  server.play(plant(0));
  await run(1500);
  assert.equal(await done, false);
  assert.equal(server.epoch, 1);
  assert.match(toasts[0], /thiết bị khác/);
  assert.equal(session.canAct, true);

  Object.assign(server, { code: 'FARM_DISABLED', status: 403 });
  const refused = session.restart();
  await run(500);
  assert.equal(await refused, false);
  Object.assign(server, { code: '', status: 0 });
  session.retry();
  await run(1500);
  assert.equal(server.epoch, 1, 'not started over behind the back of the player');
  same(session, server);

  wire.lose = 'late';
  const lost = session.restart();
  await run(60);
  wire.lose = null;
  Object.assign(server, { code: 'FARM_DISABLED', status: 403 });
  await run(2000);
  Object.assign(server, { code: '', status: 0 });
  session.retry();
  await run(1500);
  assert.equal(await lost, true, 'a request on its way may start over at any time, so it is finished');
  for (const arrive of wire.late) arrive();
  assert.equal(server.epoch, 2);
  same(session, server);
});

test('a boost carries the price on the screen', async () => {
  const server = new FakeServer(),
    { session, sync } = await visit(server),
    before = session.game.state.diamonds;
  session.dispatch(plant(0));
  session.dispatch({ type: 'boost', plot: 0 });
  assert.deepEqual(sync.queue.at(-1), {
    type: 'boost',
    plot: 0,
    maxDiamonds: before - session.game.state.diamonds,
  });
  await run(1000);
  same(session, server);
});

test('sound settings stay on the device and a file never replaces the farm', async () => {
  const server = new FakeServer(),
    first = await visit(server),
    on = first.session.toggleAudio('music');
  first.session.close();
  const second = await visit(server, first.on);
  assert.equal(second.session.settings.music, on);
  assert.throws(() => second.session.importText(), /tài khoản Ola/);
});

test('the clock follows the server and never runs ahead of it', () => {
  let here = 0;
  const clock = new ServerClock(() => here);
  clock.observe(1000, 300);
  assert.equal(clock.now(), 1000);
  here = 1000;
  clock.observe(1800, 300);
  assert.equal(clock.now(), 2000, 'a slower answer does not turn time back');
  clock.observe(1500, 100);
  assert.equal(clock.now(), 1600, 'unless this clock is proven to be ahead');
  clock.observe(9000, 100);
  assert.equal(clock.now(), 9000);
});

test('two devices on a bad connection end with the farm of the server', async () => {
  let seed = 7;
  const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const server = new FakeServer(),
    devices = [await visit(server), await visit(server)];
  for (let step = 0; step < 400; step++) {
    const { session, wire } = devices[random(2)],
      plot = random(3);
    wire.lose = random(5) ? null : random(2) ? 'request' : 'answer';
    session.dispatch(
      [plant(plot), { type: 'cancel', plot }, { type: 'boost', plot }, { type: 'harvest', plot }][
        random(4)
      ] as FarmAction
    );
    if (!random(20)) session.buyDiamonds(1);
    if (!random(60)) void session.restart();
    if (!random(15)) session.suspend();
    session.resume();
    await run(random(400));
  }
  for (const { wire, session } of devices) {
    wire.lose = null;
    session.retry();
  }
  await run(20_000);
  for (const { session } of devices) {
    session.suspend();
    session.resume();
  }
  await run(3000);
  assert.ok(server.applied > 50, `${server.applied} actions`);
  assert.equal(server.ken, 50_000 - 1000 * server.orders.size);
  for (const { session } of devices) {
    assert.equal(session.canAct, true);
    same(session, server);
  }
});

test('after a refusal, actions aimed at a machine the server has not confirmed are dropped', () => {
  const confirmed = new FarmGame(catalog);
  confirmed.state.coins = 5000;
  assert.equal(applyAction(confirmed, { type: 'buyMachine', machineType: 5 }).error, undefined);
  const owned = confirmed.state.machines[0].id,
    unknown = confirmed.state.nextId;
  for (const machine of [owned, unknown])
    for (const action of [
      { type: 'collect', machine },
      { type: 'collectAll', machine },
      { type: 'expandQueue', machine },
      { type: 'boostMachine', machine },
      { type: 'produce', recipe: 24, machine },
    ] as FarmAction[])
      assert.equal(leansOnOthers(action, confirmed.state), machine === unknown, `${action.type} ${machine}`);
  assert.equal(leansOnOthers(plant(1), confirmed.state), false);
  assert.equal(leansOnOthers({ type: 'produce', recipe: 24 }, confirmed.state), false);
});
