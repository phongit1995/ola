import { applyAction } from '../FarmActions';
import type { FarmGame } from '../FarmGame';
import { FarmSave, farmPack } from '../FarmSave';
import { GameSession } from '../GameSession';
import { EXCHANGE_CLOSED, EXCHANGE_SHORT, ONLINE_KEYS } from '../constants/OnlineDefaults';
import { SIMPLE_FARM_KEY } from '../constants/SaveKeys';
import { t } from '../i18n/I18n';
import { format } from '../Format';
import type { FarmAction } from '../types/ActionTypes';
import type { FarmCatalog } from '../types/CatalogTypes';
import type { ConnectionIssue, FarmSnapshot, KenOrder, SentAction, SnapshotCause } from '../types/OnlineTypes';
import type { FarmPack, FarmSettings, StoragePort } from '../types/SaveTypes';
import type { AudioKind, Dispatch, OnlineFarm } from '../types/SessionTypes';
import { leansOnOthers, type FarmSync } from './FarmSync';
import { takeTimes } from './FarmTimes';
import type { ServerClock } from './ServerClock';

/** Holds the farm for the length of the visit; the server keeps the real one. */
function visitStorage(pack: FarmPack): StoragePort {
  const data = new Map([[SIMPLE_FARM_KEY, JSON.stringify(pack)]]);
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
}

function readSettings(device: StoragePort, defaults: FarmSettings): FarmSettings {
  try {
    const saved = JSON.parse(device.getItem(ONLINE_KEYS.Settings) ?? '{}');
    return {
      speed: 1,
      sound: typeof saved.sound === 'boolean' ? saved.sound : defaults.sound,
      music: typeof saved.music === 'boolean' ? saved.music : defaults.music,
    };
  } catch {
    return defaults;
  }
}

/**
 * The farm of an Ola account. Actions show at once under the same rules the server uses, then travel to it; the farm it
 * answers with replaces the one on screen, with the actions still waiting played on top.
 */
export class OnlineSession extends GameSession implements OnlineFarm {
  private restarted: ((done: boolean) => void) | null = null;

  constructor(
    catalog: FarmCatalog,
    private readonly sync: FarmSync,
    clock: ServerClock,
    private readonly device: StoragePort
  ) {
    const { state, serverTime } = sync.snapshot!,
      { defaultSound, defaultMusic } = catalog.runtime!.session,
      settings = readSettings(device, { speed: 1, sound: defaultSound, music: defaultMusic }),
      pack = { ...farmPack(state, settings), clock: { version: 1 as const, savedAt: serverTime, running: true } };
    super(catalog, new FarmSave(visitStorage(pack), catalog), () => clock.now());
    sync.on('snapshot', (snapshot, cause, action) => this.take(snapshot, cause, action));
    sync.on('issue', issue => this.connection(issue));
    sync.on('order', (order, code) => this.ordered(order, code));
    sync.start();
  }

  get online(): OnlineFarm {
    return this;
  }
  get issue(): ConnectionIssue | null {
    return this.sync.issue;
  }
  get checking(): boolean {
    return this.sync.checking;
  }
  get arriving(): number {
    return this.sync.order?.diamonds ?? 0;
  }
  get received(): number {
    return this.sync.received;
  }
  get exchangeOpen(): boolean {
    return this.sync.kenExchangeEnabled;
  }
  get canAct(): boolean {
    return super.canAct && !this.held;
  }
  canDispatch(action: FarmAction): boolean {
    return super.canDispatch(action) && !this.held;
  }
  get blockedMessage(): string {
    if (this.issue) return t(`online.${this.issue}`);
    return this.sync.restarting ? t('online.restarting') : super.blockedMessage;
  }
  private get held(): boolean {
    return !!this.issue || !!this.sync.restarting;
  }

  dispatch(action: FarmAction): Dispatch {
    if (this.held) return { ok: false, result: { error: this.blockedMessage } };
    const before = this.game.state.diamonds,
      done = super.dispatch(action);
    if (done.ok) {
      const boost = action.type === 'boost' || action.type === 'boostMachine' || action.type === 'boostAnimal';
      this.sync.push(boost ? { ...action, maxDiamonds: before - this.game.state.diamonds } : action);
    }
    return done;
  }

  suspend(): void {
    super.suspend();
    this.sync.flush();
  }

  resume(): void {
    if (!this.hidden) return;
    super.resume();
    this.sync.refresh();
  }

  restart(): Promise<boolean> | boolean {
    // Nothing was asked of the server, so there is no answer to wait for; the message says why.
    if (this.held) {
      this.emit('toast', this.blockedMessage);
      return false;
    }
    this.layoutEditing = false;
    const answer = new Promise<boolean>(resolve => (this.restarted = resolve));
    this.sync.restart();
    return answer;
  }

  toggleAudio(kind: AudioKind): boolean {
    const on = super.toggleAudio(kind),
      { sound, music } = this.settings;
    try {
      this.device.setItem(ONLINE_KEYS.Settings, JSON.stringify({ sound, music }));
    } catch (error) {
      console.warn(error);
    }
    return on;
  }

  /** The server keeps the farm; a file from the device never replaces it. */
  importText(): boolean {
    throw Error(t('online.noImport'));
  }

  buyDiamonds(diamonds: number): boolean {
    const rate = this.catalog.economy!.kenExchange.kenPerDiamond;
    if (!this.sync.exchange(diamonds, diamonds * rate)) return false;
    this.emit('exchange');
    return true;
  }

  retry(): void {
    this.sync.retry();
  }

  close(): void {
    this.sync.stop();
    this.sync.flush();
    this.removeAllListeners();
  }

  private take(snapshot: FarmSnapshot, cause: SnapshotCause, refused: SentAction | null): void {
    const game = this.createGame(snapshot.state);
    this.lastWallTime = snapshot.serverTime;
    const stamp = this.wallStamp();
    game.tick((stamp - snapshot.serverTime) / 1000);
    const reason = refused ? applyAction(this.createGame(game.state), refused).error : undefined,
      waiting = this.sync.queue,
      { shown, kept } = this.replay(game, waiting),
      changed = kept.length !== waiting.length;
    this.sync.queue = kept;
    // Same farm with the server's times in it: an open window keeps what it was drawn from.
    if (!takeTimes(shown.state, this.game.state)) this.game = shown;
    this.lastWallTime = stamp;
    this.pack = this.packNow();
    if (cause !== 'ok' || changed) this.emit('replaced');
    if (cause === 'moved') this.emit('toast', t('online.moved'));
    else if (cause === 'rejected') this.emit('toast', reason ?? t('online.changed'));
    else if (changed) this.emit('toast', t('online.changed'));
    this.settleRestart(cause === 'restarted');
  }

  /** Plays the waiting actions on the confirmed farm, leaving out what no longer fits. */
  private replay(game: FarmGame, waiting: readonly SentAction[]): { shown: FarmGame; kept: SentAction[] } {
    let shown = game;
    const kept: SentAction[] = [];
    let skipped = false;
    for (const action of waiting) {
      const next = this.createGame(shown.state);
      if ((skipped && leansOnOthers(action, game.state)) || applyAction(next, action).error) {
        skipped = true;
        continue;
      }
      shown = next;
      kept.push(action);
    }
    return { shown, kept };
  }

  private settleRestart(done: boolean): void {
    if (!this.restarted || this.sync.restarting) return;
    this.restarted(done);
    this.restarted = null;
  }

  private connection(issue: ConnectionIssue | null): void {
    this.layoutEditing = false;
    if (issue && issue !== 'lost') this.settleRestart(false);
    this.emit('connection', issue);
  }

  private ordered(order: KenOrder, code: string | null): void {
    this.emit('exchange');
    this.emit(
      'toast',
      !code
        ? t('gems.done', { count: format(order.diamonds) })
        : code === EXCHANGE_SHORT
          ? t('gems.short')
          : code === EXCHANGE_CLOSED
            ? t('gems.closedNow')
            : t('gems.refused')
    );
  }
}
