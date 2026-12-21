import { runtimeConfig } from './FarmRuntime';
import { Emitter } from './Emitter';
import { FarmGame } from './FarmGame';
import { FarmSave, farmPack } from './FarmSave';
import type { FarmPack, FarmSettings } from './types/SaveTypes';
import type { FarmAction } from './types/ActionTypes';
import { applyAction } from './FarmActions';
import type { FarmCatalog } from './types/CatalogTypes';
import type { SessionEvents, Dispatch, AudioKind, SaveExport, OnlineFarm } from './types/SessionTypes';
import { SPEEDS, MAX_TICK_SECONDS } from './constants/SessionDefaults';
import { t } from './i18n/I18n';

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

/**
 * Owns the live farm, its persisted pack and every failure mode around saving.
 * Engine-free: the Cocos layer only renders this object and forwards input as actions.
 */
export class GameSession extends Emitter<SessionEvents> {
  game: FarmGame;
  pack: FarmPack;
  speed: number;
  paused = false;
  layoutEditing = false;
  hidden = false;
  storageFailed = false;
  pendingPack: FarmPack | null = null;
  /** Another window took the farm over; this one neither runs nor saves until `takeOver`. */
  displaced = false;
  /** Pause state before the menu opened, so closing the menu restores it. In real time a pause only blocks input. */
  pauseBeforeMenu: boolean | null = null;
  /** The stored save could not be read; the previous bytes are kept for export. */
  readonly recovered: boolean;
  /** The primary copy was gone, so this farm was opened from the backup. */
  readonly restoredBackup: boolean;
  private saveElapsed = 0;
  protected lastWallTime = 0;
  /** Set while the server decides; null for a farm kept on this device. */
  get online(): OnlineFarm | null {
    return null;
  }
  get realTime(): boolean {
    return this.catalog.timeMode === 'real';
  }
  get runtime() {
    return runtimeConfig(this.catalog);
  }
  get availableSpeeds(): readonly number[] {
    return this.realTime ? [1] : SPEEDS;
  }

  constructor(
    readonly catalog: FarmCatalog,
    readonly saver: FarmSave,
    private readonly now: () => number = Date.now
  ) {
    super();
    let loaded: FarmPack | null = null,
      recovered = false,
      restored = false;
    try {
      loaded = saver.loadOrphanBackup();
      restored = loaded !== null;
      loaded ??= saver.load();
    } catch {
      recovered = true;
    }
    this.recovered = recovered;
    this.restoredBackup = restored;
    if (recovered) {
      this.storageFailed = true;
      this.paused = true;
    }
    const settings: FarmSettings = {
      ...(loaded?.settings ?? {
        speed: 1,
        sound: this.runtime.session.defaultSound,
        music: this.runtime.session.defaultMusic,
      }),
    };
    if (this.realTime) settings.speed = 1;
    this.game = this.createGame(loaded?.free ?? null);
    this.pack = farmPack(this.game.state, settings);
    this.speed = settings.speed;
    this.lastWallTime = loaded?.clock?.savedAt ?? this.wallStamp();
    if (this.realTime && loaded?.clock && !recovered) this.advanceOffline(loaded.clock.running);
  }

  createGame(saved: unknown = null): FarmGame {
    return new FarmGame(this.catalog, saved);
  }
  get settings(): FarmSettings {
    return this.pack.settings;
  }
  get canAct(): boolean {
    return !this.paused && !this.layoutEditing && !this.hidden && !this.storageFailed;
  }
  canDispatch(action: FarmAction): boolean {
    return action.type === 'moveBuilding' ? this.layoutEditing && !this.hidden && !this.storageFailed : this.canAct;
  }
  /** Why input is refused. Real time never stops for the menu or building moves, so name what is open instead. */
  get blockedMessage(): string {
    if (this.displaced) return t('elsewhere.title');
    if (!this.realTime || this.storageFailed || this.hidden) return t('session.paused');
    return this.layoutEditing ? t('session.arranging') : t('session.menuOpen');
  }
  beginLayout(): boolean {
    if (this.hidden || this.storageFailed || this.displaced || !this.game.simple) return false;
    this.tick(0);
    this.leaveMenu();
    if (this.storageFailed) return false;
    this.layoutEditing = true;
    if (this.realTime && !this.save()) return false;
    this.emit('paused', true);
    return true;
  }
  endLayout(): void {
    this.tick(0);
    this.layoutEditing = false;
    if (this.realTime) this.save();
    this.emit('paused', this.paused || this.hidden || this.storageFailed);
  }

  protected wallStamp(): number {
    const value = this.now();
    return Number.isSafeInteger(value) && value >= 0 ? Math.max(this.lastWallTime, value) : this.lastWallTime;
  }

  protected packNow(state = this.game.state, savedAt = this.lastWallTime): FarmPack {
    return {
      ...farmPack(state, { ...this.pack.settings, speed: this.realTime ? 1 : this.speed }),
      ...(this.realTime ? { clock: { version: 1 as const, savedAt, running: true } } : {}),
    };
  }

  /** Make this the window that saves. True when that replaced the farm on screen with a newer one. */
  private claim(): boolean {
    let newer = this.saver.claim();
    if (this.displaced) newer ??= this.packNow();
    if (newer) this.adopt(this.caughtUp(newer));
    return newer !== null;
  }

  /** Play here from now on, continuing from what another window saved last. */
  takeOver(): boolean {
    try {
      this.claim();
      return true;
    } catch {
      this.failSave(this.caughtUp(this.packNow()));
      return false;
    }
  }

  private stepAside(): void {
    this.layoutEditing = false;
    this.displaced = true;
    this.paused = true;
    this.emit('displaced');
    this.emit('paused', true);
  }

  /**
   * The only way to storage. False leaves the store as it was: the save failed, this window stepped aside, or it had to
   * catch up with another one first. The last drops `next`, whose price and target the player chose on an older farm.
   */
  private persist(next: FarmPack): boolean {
    try {
      if (this.saver.takenOver()) {
        this.stepAside();
        return false;
      }
      if (!this.saver.current && this.claim()) {
        this.emit('toast', t('save.continuedElsewhere'));
        return false;
      }
      this.saver.save(next);
      return true;
    } catch {
      this.failSave(next);
      return false;
    }
  }

  /** The pack as it stands now, with the time since it was saved lived through once. */
  private caughtUp(pack: FarmPack): FarmPack {
    if (!this.realTime || !pack.clock) return pack;
    const savedAt = Math.max(pack.clock.savedAt, this.now()),
      seconds = (savedAt - pack.clock.savedAt) / 1000,
      game = this.createGame(pack.free);
    if (pack.clock.running && this.runtime.session.offlineProgressEnabled)
      game.tick(Math.min(seconds, this.runtime.session.maxOfflineSeconds ?? seconds));
    return { ...pack, free: game.state, clock: { version: 1, savedAt, running: true } };
  }

  /** Offline advancement only finishes already paid work. Persist before publishing it. */
  private advanceOffline(running = true): void {
    if (!this.realTime || this.storageFailed) return;
    const stamp = this.wallStamp(),
      seconds = (stamp - this.lastWallTime) / 1000;
    if (seconds <= 0) return;
    const candidate = this.createGame(this.game.state);
    if (running && this.runtime.session.offlineProgressEnabled)
      candidate.tick(Math.min(seconds, this.runtime.session.maxOfflineSeconds ?? seconds));
    const next = this.packNow(candidate.state, stamp);
    if (!this.persist(next)) return;
    this.game = candidate;
    this.pack = next;
    this.lastWallTime = stamp;
    this.emit('replaced');
  }

  suspend(): void {
    if (this.hidden) return;
    this.tick(0);
    this.hidden = true;
    this.save();
  }

  resume(): void {
    if (!this.hidden) return;
    this.hidden = false;
    const shown = this.game;
    // A farm taken from another window has already lived through the time since its save.
    if (!this.storageFailed && this.takeOver() && this.game === shown) this.advanceOffline();
  }

  /** Apply to a candidate, persist, then publish. A failed save keeps the visible farm and pauses. */
  dispatch(action: FarmAction): Dispatch {
    // Input can arrive before the next frame. Start new work at this wall-clock instant.
    if (this.realTime) this.tick(0);
    if (!this.canDispatch(action)) return { ok: false, result: { error: this.blockedMessage } };
    const candidate = this.createGame(this.game.state);
    const result = applyAction(candidate, action);
    if (result.error) return { ok: false, result };
    const next = this.packNow(candidate.state);
    if (!this.persist(next)) return { ok: false, result };
    this.game = candidate;
    this.pack = next;
    this.pendingPack = null;
    this.emit('committed', action, result);
    return { ok: true, result };
  }

  tick(dt: number): void {
    if (this.hidden || this.displaced || !Number.isFinite(dt) || dt < 0) return;
    if (this.realTime) {
      const stamp = this.wallStamp();
      // Like Hay Day, the menu and building moves never stop the farm; only a failed save freezes it.
      // Moving the clock backwards never replays time.
      if (!this.storageFailed) this.game.tick((stamp - this.lastWallTime) / 1000);
      this.lastWallTime = stamp;
    } else if (this.canAct) this.game.tick(Math.min(MAX_TICK_SECONDS, dt) * this.speed);
    this.saveElapsed += dt;
    if (this.saveElapsed >= this.runtime.session.autosaveSeconds) {
      this.saveElapsed = 0;
      this.save();
    }
  }

  save(): boolean {
    if (this.storageFailed || this.displaced) return false;
    const next = this.packNow();
    if (!this.persist(next)) return false;
    this.pack = next;
    this.pendingPack = null;
    return true;
  }

  private failSave(next: FarmPack): void {
    this.layoutEditing = false;
    this.displaced = false;
    this.pendingPack = clone(next);
    this.storageFailed = true;
    this.paused = true;
    this.emit('saveFailed');
    this.emit('paused', true);
    this.emit('toast', t('save.failed'));
  }

  retrySave(): boolean {
    if (!this.pendingPack) {
      this.emit('toast', t('save.importOrRestore'));
      return false;
    }
    try {
      const newer = this.saver.claim();
      if (newer) {
        // Another window kept playing while this one was stuck; its farm wins over the one action waiting here.
        this.adopt(this.caughtUp(newer));
        this.emit('toast', t('save.continuedElsewhere'));
        return true;
      }
      const candidate = this.saver.parse(JSON.stringify(this.pendingPack));
      // Storage failure paused the farm; retry must not replay that waiting interval.
      // The waiting farm may already have lived further than a clock that was set back since.
      if (this.realTime) {
        const savedAt = Math.max(candidate.clock?.savedAt ?? 0, this.wallStamp());
        candidate.clock = { version: 1, savedAt, running: true };
      }
      this.saver.save(candidate);
      this.adopt(candidate);
      this.emit('toast', t('save.retried'));
      return true;
    } catch {
      this.emit('toast', t('save.stillFailing'));
      return false;
    }
  }

  /** Replace the live farm with a pack that is already persisted and leave every failure mode. */
  private adopt(pack: FarmPack): void {
    this.layoutEditing = false;
    this.pack = pack;
    this.game = this.createGame(pack.free);
    this.speed = this.realTime ? 1 : pack.settings.speed;
    this.lastWallTime = pack.clock?.savedAt ?? this.wallStamp();
    if (!pack.clock?.running) this.lastWallTime = this.wallStamp();
    this.pendingPack = null;
    this.storageFailed = false;
    this.displaced = false;
    this.paused = false;
    this.pauseBeforeMenu = null;
    this.emit('replaced');
    this.emit('paused', false);
  }

  /**
   * Throws with a player-readable message when the text is not a valid save of this profile. False when the farm was
   * taken in but saving stopped right after; the usual retry then applies.
   */
  importText(text: string): boolean {
    const candidate = this.saver.parse(text);
    this.createGame(candidate.free);
    this.saver.importText(text);
    this.adopt(candidate);
    this.advanceOffline(candidate.clock?.running ?? false);
    return this.save();
  }

  /** The server answers an online restart later. */
  restart(): boolean | Promise<boolean> {
    this.layoutEditing = false;
    if (this.displaced) return false;
    if (this.storageFailed) {
      this.emit('toast', t('save.restoreBeforeRestart'));
      return false;
    }
    const next = this.createGame(),
      candidate = this.packNow(next.state, this.wallStamp());
    if (!this.persist(candidate)) return false;
    this.pack = candidate;
    this.game = next;
    this.lastWallTime = candidate.clock?.savedAt ?? this.lastWallTime;
    this.pauseBeforeMenu = null;
    this.paused = false;
    this.emit('replaced');
    this.emit('paused', false);
    return true;
  }

  setSpeed(speed: number): boolean {
    if (!this.availableSpeeds.includes(speed)) return false;
    this.speed = speed;
    this.save();
    return true;
  }

  toggleAudio(kind: AudioKind): boolean {
    const settings = this.pack.settings;
    settings[kind] = !settings[kind];
    this.save();
    return settings[kind];
  }

  togglePause(): void {
    if (this.storageFailed || this.displaced) return;
    this.tick(0);
    this.paused = !this.paused;
    if (this.realTime) this.save();
    this.emit('paused', this.paused);
  }

  /** The menu always blocks input; closing it restores whatever the player had before. Real time keeps running. */
  enterMenu(): void {
    if (this.pauseBeforeMenu !== null) return;
    this.tick(0);
    this.pauseBeforeMenu = this.paused;
    this.paused = true;
    if (this.realTime) this.save();
    this.emit('paused', true);
  }

  leaveMenu(): void {
    if (this.pauseBeforeMenu === null) return;
    this.tick(0);
    this.paused = this.storageFailed || this.displaced || this.pauseBeforeMenu;
    this.pauseBeforeMenu = null;
    if (this.realTime) this.save();
    this.emit('paused', this.paused);
  }

  exportText(): string {
    return JSON.stringify(this.packNow(), null, 2);
  }

  exportSource(kind: SaveExport): string | null {
    switch (kind) {
      case 'legacy':
        return this.saver.legacySource();
      case 'legacy-backup':
        return this.saver.legacyBackup();
      case 'source':
        return this.saver.source();
      case 'backup':
        return this.saver.backup();
      case 'pending':
        return this.pendingPack ? JSON.stringify(this.pendingPack, null, 2) : null;
      default:
        return this.exportText();
    }
  }
}
