import { runtimeConfig } from './FarmRuntime';
import { FarmGame } from './FarmGame';
import { FARM_KEY, SIMPLE_FARM_KEY, PREVIOUS_SAVE_KEYS, SAVE_ORIGIN } from './constants/SaveKeys';
import type { FarmCatalog } from './types/CatalogTypes';
import type { FarmState } from './types/StateTypes';
import { isRecord } from './utils/TypeGuards';
import { needsResidentSlots } from './FarmMigration';
import type { FarmSettings, FarmPack, ImportTicket, StoragePort } from './types/SaveTypes';
import { t } from './i18n/I18n';

/** One pack constructor for autosave, actions, restart and export. */
export function farmPack(free: FarmState, settings: FarmSettings): FarmPack {
  return {
    version: free.version === 7 ? 6 : free.version === 6 ? 5 : free.version === 5 ? 4 : 2,
    ...(free.contentProfile === 'simple-1' ? { contentProfile: 'simple-1' as const } : {}),
    current: 'free',
    free,
    settings: { ...settings },
  };
}

/** A separate slot preserves every byte of the full farm and its recovery copies. */
export class FarmSave {
  readonly key: string;
  /** Text this instance wrote last; a matching primary needs no re-validation before it becomes the backup. */
  private lastWritten: string | null = null;
  /** Primary text this instance last read or wrote; anything else at `claim` came from another window. */
  private seen: string | null = null;
  /** The backup as this instance last read or wrote it; tells a rescued farm from another window's newer one. */
  private seenBackup: string | null = null;
  /** Where the farm in memory came from, and whether another account can still take it over. */
  private origin: number = SAVE_ORIGIN.none;
  private inherited = false;
  /** How often this window went on with a farm that another one had saved. */
  private handovers = 0;
  /** Names this window among all that have the same farm open. */
  private readonly id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  private readonly windowKey: string;
  private held = false;
  constructor(
    private storage: StoragePort,
    private catalog: FarmCatalog
  ) {
    this.key = catalog.contentProfile === 'simple-1' ? SIMPLE_FARM_KEY : FARM_KEY;
    this.windowKey = this.key + '.window';
  }
  /** Cocos replaces a blocked localStorage with functions that only warn and return undefined. */
  private read(key: string): string | null {
    return this.storage.getItem(key) ?? null;
  }
  /** Read every write back: blocked storage accepts and drops it without an error. */
  private write(key: string, text: string): void {
    this.storage.setItem(key, text);
    if (this.read(key) !== text) throw Error(t('save.notKept'));
  }
  private prepare(value: unknown): FarmPack {
    const simple = this.catalog.contentProfile === 'simple-1';
    if (simple && isRecord(value) && [1, 2, 3].includes(value.version)) throw Error(t('save.oldProfile'));
    if (
      !isRecord(value) ||
      !(simple
        ? [4, 5, 6].includes(value.version) && value.contentProfile === 'simple-1'
        : [1, 2].includes(value.version)) ||
      value.current !== 'free' ||
      !isRecord(value.settings) ||
      ![1, 6, 12].includes(value.settings.speed) ||
      typeof value.settings.sound !== 'boolean' ||
      (value.settings.music !== undefined && typeof value.settings.music !== 'boolean') ||
      !isRecord(value.free) ||
      value.free.version !== value.version + 1
    )
      throw Error(t('save.unsupported'));
    const free = new FarmGame(this.catalog, value.free).state;
    if (
      value.clock !== undefined &&
      (!isRecord(value.clock) ||
        value.clock.version !== 1 ||
        !Number.isSafeInteger(value.clock.savedAt) ||
        value.clock.savedAt < 0 ||
        typeof value.clock.running !== 'boolean')
    )
      throw Error(t('save.badClock'));
    return {
      ...farmPack(free, {
        speed: value.settings.speed,
        sound: value.settings.sound,
        music: value.settings.music ?? value.settings.sound,
      }),
      ...(value.clock
        ? { clock: { version: 1 as const, savedAt: value.clock.savedAt, running: value.clock.running } }
        : {}),
    };
  }
  private sourceKey(key: string): string {
    return this.read(key) !== null ? key : PREVIOUS_SAVE_KEYS[key];
  }
  private backupFor(key: string): string | null {
    const current = this.read(key + '.backup');
    return current !== null ? current : this.read(key) === null ? this.read(PREVIOUS_SAVE_KEYS[key] + '.backup') : null;
  }
  load(): FarmPack | null {
    const key = this.sourceKey(this.key),
      raw = this.read(key);
    this.seen = this.read(this.key);
    this.seenBackup = this.read(this.key + '.backup');
    if (raw === null) return null;
    const pack = this.parse(raw);
    this.cameFrom(key);
    return pack;
  }
  private originOf(key: string): number {
    if (key !== this.key && key !== this.key + '.backup') return SAVE_ORIGIN.renamed;
    return this.storage.fromDevice?.(key) ? SAVE_ORIGIN.device : SAVE_ORIGIN.own;
  }
  private cameFrom(key: string): void {
    this.origin = this.originOf(key);
    this.inherited = this.storage.fromDevice?.(key) ?? false;
  }
  /**
   * One window saves at a time. Merging two live farms cannot be made safe on localStorage, which has no transactions,
   * so opening or returning to a window takes the farm over and the other one stops writing. The other one may already
   * be past its check when that happens; `current` catches the save it then finishes.
   * Returns the farm to continue from when another window saved it since this one last looked, else null.
   */
  claim(): FarmPack | null {
    if (this.current) return null;
    this.held = false;
    this.write(this.windowKey, this.id);
    // The farm on screen was the device's, and another account has made it its own.
    const lost = this.inherited && !!this.storage.lostDeviceFarm?.(),
      // Without the device's farm this account looks for its own the way it would on opening.
      newer = lost ? (this.loadOrphanBackup() ?? this.load()) : this.changed() ? this.stored() : null;
    // Only a farm that was handed over counts as seen; a failure above leaves the next claim to look again.
    this.seen = this.read(this.key);
    this.seenBackup = this.read(this.key + '.backup');
    if (lost && !newer) {
      this.origin = SAVE_ORIGIN.none;
      this.inherited = false;
    } else if (newer && !lost) this.cameFrom(this.seen !== null ? this.key : this.key + '.backup');
    this.held = true;
    if (!newer && !lost) return null;
    this.handovers++;
    return newer ?? this.newFarm();
  }
  private stored(): FarmPack | null {
    const raw = this.read(this.key);
    return raw === null ? this.readOrphan() : this.parse(raw);
  }
  private newFarm(): FarmPack {
    const { defaultSound, defaultMusic } = runtimeConfig(this.catalog).session;
    return farmPack(new FarmGame(this.catalog).state, { speed: 1, sound: defaultSound, music: defaultMusic });
  }
  /**
   * Another window saved since this one last looked. A copy that merely vanished is no change: the holder has the newest
   * farm and writes it again, whatever older copy shows up underneath.
   */
  private changed(): boolean {
    const raw = this.read(this.key);
    if (raw !== null) return raw !== this.seen && this.originOf(this.key) <= this.origin;
    const backup = this.key + '.backup';
    return this.read(backup) !== this.seenBackup && this.originOf(backup) <= this.origin && this.readOrphan() !== null;
  }
  /** This window holds the farm and nobody saved since; otherwise `claim` before writing. */
  get current(): boolean {
    return this.held && !this.takenOver() && !this.changed();
  }
  takenOver(): boolean {
    const owner = this.held ? this.read(this.windowKey) : null;
    return owner !== null && owner !== this.id;
  }
  /** The backup when only the primary copy is gone; null when a primary exists or no backup can be read as a farm. */
  loadOrphanBackup(): FarmPack | null {
    this.seenBackup = this.read(this.key + '.backup');
    const pack = this.readOrphan();
    if (pack) this.cameFrom(this.key + '.backup');
    return pack;
  }
  private readOrphan(): FarmPack | null {
    if (this.read(this.key) !== null) return null;
    const raw = this.read(this.key + '.backup');
    if (raw === null) return null;
    try {
      return this.parse(raw);
    } catch {
      // Unusable bytes must not keep a player without any farm from starting one.
      return null;
    }
  }
  parse(text: string): FarmPack {
    if (text.length > 2_000_000) throw Error(t('save.tooLarge'));
    return this.prepare(JSON.parse(text));
  }
  save(pack: FarmPack): void {
    const next = this.prepare(pack),
      previous = this.previous();
    if (previous !== null) {
      if (previous !== this.lastWritten) this.parse(previous);
      this.preserveMigration(previous);
      // While only the backup is left it is the sole copy of the farm; write the primary before touching it.
      if (this.read(this.key) !== null || this.read(this.key + '.backup') === null) {
        this.write(this.key + '.backup', previous);
        this.seenBackup = previous;
      }
    }
    this.writePrimary(JSON.stringify(next));
  }
  private writePrimary(text: string): void {
    this.write(this.key, text);
    this.lastWritten = text;
    this.seen = text;
    this.origin = SAVE_ORIGIN.own;
    this.inherited = false;
  }
  importText(text: string): FarmPack {
    const next = this.parse(text);
    // The player replaces the farm on purpose, whichever window saved it last.
    this.write(this.windowKey, this.id);
    const previous = this.source();
    if (previous !== null) this.preserveMigration(previous);
    this.preserveMigration(text);
    if (previous !== null) this.write(this.key + '.before-import', previous);
    this.storage.setItem(this.key + '.import-source', text);
    this.writePrimary(JSON.stringify(next));
    this.held = true;
    return next;
  }
  source(): string | null {
    return this.read(this.sourceKey(this.key));
  }
  /** The copy a save moves to the backup; null when only a backup, or a copy older than the farm in memory, is left. */
  private previous(): string | null {
    const key = this.sourceKey(this.key);
    if (this.originOf(key) > this.origin || (key !== this.key && this.readOrphan())) return null;
    return this.read(key);
  }
  ticket(): ImportTicket {
    return { holder: this.read(this.windowKey), handovers: this.handovers, copies: this.copies() };
  }
  /**
   * No other window has had the farm since the ticket was drawn. A window that cannot save may draw one while another
   * holds the farm; the holder then stays the same, and only what it saved tells that it went on playing.
   */
  stillAt(ticket: ImportTicket): boolean {
    if (this.handovers !== ticket.handovers) return false;
    const holder = this.read(this.windowKey);
    if (holder === this.id) return true;
    const copies = this.copies();
    return holder === ticket.holder && copies.every((text, i) => text === ticket.copies[i]);
  }
  private copies(): (string | null)[] {
    return [this.read(this.key), this.read(this.key + '.backup')];
  }
  private preserveMigration(raw: string): void {
    if (this.catalog.contentProfile !== 'simple-1') return;
    let value: any;
    try {
      value = JSON.parse(raw);
    } catch {
      return;
    }
    if (!isRecord(value)) return;
    if (
      value.contentProfile === 'simple-1' &&
      [5, 6].includes(value.free?.version) &&
      this.read(this.key + '.before-two-buildings-v7') === null
    )
      this.storage.setItem(this.key + '.before-two-buildings-v7', raw);
    if (needsResidentSlots(value.free) && this.read(this.key + '.before-animal-slots-v1') === null)
      this.storage.setItem(this.key + '.before-animal-slots-v1', raw);
    if (
      value.contentProfile === 'simple-1' &&
      isRecord(value.free) &&
      !('husbandry' in value.free) &&
      this.read(this.key + '.before-town-husbandry') === null
    )
      this.storage.setItem(this.key + '.before-town-husbandry', raw);
    if (value.version === 4 && value.free?.version === 5 && this.read(this.key + '.before-layout-v6') === null)
      this.storage.setItem(this.key + '.before-layout-v6', raw);
    if (
      value.free?.version === 6 &&
      value.free?.buildingLayout?.version === 1 &&
      this.read(this.key + '.before-fixed-roads-v2') === null
    )
      this.storage.setItem(this.key + '.before-fixed-roads-v2', raw);
    if (
      value.free?.version === 6 &&
      [1, 2].includes(value.free?.buildingLayout?.version) &&
      this.read(this.key + '.before-large-pens-v3') === null
    )
      this.storage.setItem(this.key + '.before-large-pens-v3', raw);
    if (
      value.free?.version === 6 &&
      [1, 2, 3].includes(value.free?.buildingLayout?.version) &&
      this.read(this.key + '.before-four-field-pens-v4') === null
    )
      this.storage.setItem(this.key + '.before-four-field-pens-v4', raw);
    if (
      value.free?.version === 6 &&
      [1, 2, 3, 4].includes(value.free?.buildingLayout?.version) &&
      this.read(this.key + '.before-large-machines-v5') === null
    )
      this.storage.setItem(this.key + '.before-large-machines-v5', raw);
  }
  backup(): string | null {
    return this.backupFor(this.key);
  }
  legacySource(): string | null {
    return this.read(this.sourceKey(FARM_KEY));
  }
  legacyBackup(): string | null {
    return this.backupFor(FARM_KEY);
  }
}
