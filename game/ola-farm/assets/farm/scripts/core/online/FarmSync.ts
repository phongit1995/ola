import { Emitter } from '../Emitter';
import {
  EXCHANGE_CLOSED,
  FARM_NOT_OPENED,
  ISSUE_OF_CODE,
  LOST_AFTER,
  MAX_ACTIONS,
  MAX_WAITING,
  RETRY_MS,
  SEND_GAP_MS,
} from '../constants/OnlineDefaults';
import type {
  CommandReply,
  ConnectionIssue,
  FarmCommand,
  FarmReply,
  FarmSnapshot,
  FarmVersion,
  KenOrder,
  OpenReply,
  OrderReply,
  PendingWork,
  SentAction,
  SettleReply,
  SnapshotCause,
  SyncEvents,
  SyncOptions,
} from '../types/OnlineTypes';
import type { FarmState } from '../types/StateTypes';

/** Nothing but what this device asked for has changed the farm since `base`. */
const follows = (snapshot: FarmSnapshot, base: FarmVersion, changes = 1): boolean =>
  snapshot.epoch === base.epoch && snapshot.revision === base.revision + changes;
/**
 * True when an earlier refusal may change what the action means: jobs, tray batches, animals and machines bought after
 * `confirmed` are numbered as they appear, and a boost (`maxDiamonds`) would pay for whatever stands there instead.
 */
export const leansOnOthers = (action: SentAction, confirmed: FarmState): boolean =>
  ['job', 'batch', 'animal', 'maxDiamonds'].some(field => field in action) ||
  ('machine' in action &&
    action.machine !== undefined &&
    !confirmed.machines.some(machine => machine.id === action.machine));

/**
 * Delivers the player's actions to the server in order, one request at a time, and reports the farm that comes back.
 * Everything unconfirmed is kept on the device and repeated under the same id, so a lost answer costs nothing.
 */
export class FarmSync extends Emitter<SyncEvents> {
  snapshot: FarmSnapshot | null = null;
  kenExchangeEnabled = false;
  issue: ConnectionIssue | null = null;
  /** The player asked to try again and the server has not answered yet; the notice stays until it does. */
  checking = false;
  /** Actions shown on screen that no request carries yet. */
  queue: SentAction[] = [];
  command: FarmCommand | null = null;
  order: KenOrder | null = null;
  /** A restart the server has not answered. */
  restarting: string | null = null;
  /** It was sent, but no answer came. */
  private restartLost = false;
  /** Diamonds of an exchange that finished after an earlier visit had ended. */
  received = 0;
  /** The farm that `queue` was chosen on. */
  private base: FarmVersion | null = null;
  private stale = false;
  private sending = false;
  private failures = 0;
  private lastSent = -Infinity;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private stopped = true;
  private readonly visit: string;

  constructor(private readonly options: SyncOptions) {
    super();
    this.visit = options.newId();
  }

  /** Reads the farm, then delivers what earlier visits left behind. Rejects when the server cannot be reached. */
  async open(): Promise<ConnectionIssue | null> {
    this.issue = null;
    // Only those here now: two windows opening together would otherwise keep taking the same work from each other.
    const left = this.options.store.visits().filter(visit => visit !== this.visit);
    await this.read();
    while (!this.stops()) {
      if (this.command) await this.sendWork(false);
      else if (this.order) await this.settleOrder(this.order);
      else {
        this.accept(this.snapshot!, this.sameAsBase() ? 'ok' : 'moved');
        if (this.queue.length) await this.sendWork(false);
        else if (left.length) this.claim(left.shift()!);
        else break;
      }
    }
    return this.issue;
  }

  /** From here on actions are delivered in the background. */
  start(): void {
    this.stopped = false;
    this.schedule();
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  push(action: SentAction): void {
    this.queue.push(action);
    this.keep();
    if (this.queue.length >= MAX_WAITING) this.setIssue('lost');
    this.schedule();
  }

  /** Leaving the page: send now, in a request that outlives it. An unanswered one is repeated on return. */
  flush(): void {
    if (this.sending || this.issue || !(this.command || this.queue.length)) return;
    void this.run(true);
  }

  /** Coming back after a while: another device may have played. */
  refresh(): void {
    this.stale = true;
    this.schedule();
  }

  /** The player asked to try again. */
  retry(): void {
    this.stale = true;
    this.failures = 0;
    // The notice stays, and the farm stopped, until the server says otherwise; only its button shows the wait.
    if (this.issue) {
      this.checking = true;
      this.emit('issue', this.issue);
    }
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.schedule(0);
  }

  /** Starts over once everything done so far is delivered; given up when another device played in between. */
  restart(): void {
    if (this.restarting) return;
    this.restarting = this.options.newId();
    this.restartLost = false;
    this.schedule();
  }

  exchange(diamonds: number, ken: number): boolean {
    if (this.order || this.restarting || this.issue || !this.kenExchangeEnabled) return false;
    this.order = { orderId: this.options.newId(), diamonds, ken };
    this.keep();
    this.schedule();
    return true;
  }

  private get busy(): boolean {
    return !!(this.command || this.queue.length || this.restarting || this.order || this.stale);
  }

  private schedule(delay?: number): void {
    if (this.stopped || this.sending || this.timer || !this.busy) return;
    if (this.stops()) return;
    const wait =
      delay ??
      (this.failures
        ? RETRY_MS[Math.min(this.failures, RETRY_MS.length) - 1]
        : Math.max(0, this.lastSent + SEND_GAP_MS - this.options.clock.elapsed()));
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.run();
    }, wait);
  }

  private async run(keepalive = false): Promise<void> {
    if (this.sending) return;
    this.sending = true;
    try {
      await this.deliver(keepalive);
      this.failures = 0;
      if (this.issue === 'lost') this.setIssue(null);
    } catch (error) {
      console.warn(error);
      this.failures++;
      if (this.failures >= LOST_AFTER) this.setIssue('lost');
    } finally {
      this.sending = false;
      this.schedule();
    }
  }

  /** One request. Whatever may already have reached the server is settled before anything new is sent. */
  private async deliver(keepalive = false): Promise<void> {
    if (this.command) return this.sendWork(keepalive);
    if (this.order) return this.sendOrder(this.order);
    if (this.queue.length) return this.sendWork(keepalive);
    if (this.restarting) return this.sendRestart(this.restarting);
    if (this.stale) return this.reread();
  }

  private async sendWork(keepalive: boolean): Promise<void> {
    if (!this.command) {
      this.command = {
        commandId: this.options.newId(),
        ...this.base!,
        actions: this.queue.splice(0, MAX_ACTIONS),
      };
      this.keep();
    }
    return this.sendCommand(this.command, keepalive);
  }

  private async sendCommand(command: FarmCommand, keepalive: boolean): Promise<void> {
    const reply = await this.call<CommandReply>('/actions', command, keepalive);
    if (!reply.ok) return this.stops() ? undefined : this.refused(reply.code);
    const { status, applied, snapshot } = reply.data;
    this.command = null;
    if (status === 'stale' || !follows(snapshot, command, applied ? 1 : 0)) return this.accept(snapshot, 'moved');
    if (status === 'rejected') {
      // The rest is still wanted, except what may now mean something else.
      this.queue = [...command.actions.slice(applied + 1), ...this.queue].filter(
        action => !leansOnOthers(action, snapshot.state)
      );
      return this.accept(snapshot, 'rejected', command.actions[applied] ?? null);
    }
    this.accept(snapshot, 'ok');
  }

  private async sendRestart(commandId: string): Promise<void> {
    let reply: FarmReply<CommandReply>;
    try {
      reply = await this.call<CommandReply>('/restart', { commandId, ...this.base! });
    } catch (error) {
      this.restartLost = true;
      throw error;
    }
    if (!reply.ok && this.stops()) return;
    this.restarting = null;
    if (!reply.ok) return this.refused(reply.code);
    this.accept(reply.data.snapshot, reply.data.status === 'ok' ? 'restarted' : 'moved');
  }

  private async sendOrder(order: KenOrder): Promise<void> {
    const reply = await this.call<OrderReply>('/exchanges', order);
    if (!reply.ok && reply.code === EXCHANGE_CLOSED) this.kenExchangeEnabled = false;
    if (reply.ok) {
      this.order = null;
      const { snapshot } = reply.data;
      this.accept(snapshot, follows(snapshot, this.base!) ? 'ok' : 'moved');
      return this.emit('order', order, null);
    }
    // Refused, but an earlier try may still be on its way: only a settled order is safe to forget.
    if (this.stops()) return;
    const completed = await this.settleOrder(order);
    if (!this.order) this.emit('order', order, completed ? null : reply.code);
  }

  /** Closes an order instead of repeating it: it is paid already, or the server makes sure that it never will be. */
  private async settleOrder(order: KenOrder): Promise<boolean> {
    const reply = await this.call<SettleReply>(`/exchanges/${order.orderId}/settle`, {});
    if (!reply.ok) {
      if (this.stops()) return false;
      throw Error(reply.code);
    }
    const { completed, snapshot } = reply.data;
    this.order = null;
    // Nobody listens yet when it was left by an earlier visit.
    if (completed && this.stopped) this.received += order.diamonds;
    this.accept(snapshot, follows(snapshot, this.base!, completed ? 1 : 0) ? 'ok' : 'moved');
    return completed;
  }

  private async reread(): Promise<void> {
    if (await this.read()) this.accept(this.snapshot!, this.sameAsBase() ? 'ok' : 'moved');
  }

  /** What it means for waiting actions is decided once an unanswered command or order has its own answer. */
  private async read(): Promise<boolean> {
    const reply = await this.call<OpenReply>('/open', {});
    if (!reply.ok) {
      if (this.stops()) return false;
      throw Error(reply.code);
    }
    this.stale = false;
    this.kenExchangeEnabled = reply.data.kenExchangeEnabled;
    this.snapshot = reply.data.snapshot;
    return true;
  }

  private sameAsBase(): boolean {
    return !this.base || follows(this.snapshot!, this.base, 0);
  }

  private accept(snapshot: FarmSnapshot, cause: SnapshotCause, action: SentAction | null = null): void {
    this.snapshot = snapshot;
    this.base = { epoch: snapshot.epoch, revision: snapshot.revision };
    // Whatever waited was chosen on a farm that no longer exists.
    if (cause === 'moved' || cause === 'restarted') this.queue = [];
    if (cause === 'moved') this.restarting = null;
    // The listener may drop waiting actions that no longer fit, so what is kept is written after it.
    this.emit('snapshot', snapshot, cause, action);
    this.keep();
  }

  /** A command the server will never take: forget it and read the farm again. */
  private refused(code: string): void {
    this.command = null;
    this.queue = [];
    this.stale = true;
    this.keep();
    if (code !== FARM_NOT_OPENED) console.warn('Ola Farm: ' + code);
  }

  /** The last answer needs the player; the work stays as it is until then. */
  private stops(): boolean {
    return this.issue !== null && this.issue !== 'lost' && !this.checking;
  }

  private async call<T>(path: string, body: object, keepalive = false): Promise<FarmReply<T>> {
    const { clock, transport, catalogVersion } = this.options,
      sent = clock.elapsed();
    this.lastSent = sent;
    const reply = await transport.call<T>(path, { ...body, catalogVersion }, keepalive);
    if (reply.ok) {
      const { snapshot } = reply.data as { snapshot?: FarmSnapshot };
      if (snapshot) clock.observe(snapshot.serverTime, clock.elapsed() - sent);
      // The answer the player was waiting for: whatever stopped the game is over.
      if (this.checking && this.issue !== 'lost') this.setIssue(null);
      return reply;
    }
    if (reply.status === 401) this.setIssue('signedOut');
    else if (reply.code in ISSUE_OF_CODE) this.setIssue(ISSUE_OF_CODE[reply.code as keyof typeof ISSUE_OF_CODE]);
    return reply;
  }

  private setIssue(issue: ConnectionIssue | null): void {
    // The same answer after a check is news too: the notice goes back from waiting to asking.
    const checked = this.checking;
    this.checking = false;
    if (this.issue === issue && !checked) return;
    this.issue = issue;
    // Not started over later behind the player's back, unless a request may already be doing it.
    if (this.stops() && !this.restartLost) this.restarting = null;
    this.emit('issue', issue);
  }

  /** Failing to write only loses the safety net; the server still gets the actions. */
  private keep(): void {
    const { command, queue, order, base } = this,
      { catalogVersion } = this.options,
      waiting = base && (command || queue.length || order);
    this.write(this.visit, waiting ? { catalogVersion, ...base, command, queue, order } : null);
  }

  /** Takes over what another visit left unconfirmed. */
  private claim(visit: string): void {
    const work = this.left(visit);
    // First, so that a nearly full device has room for it under the own name.
    this.write(visit, null);
    if (work) {
      // Another build may have other prices behind the same action; what the server did not get is given up.
      const fits = work.catalogVersion === this.options.catalogVersion;
      this.command = fits ? work.command : null;
      this.queue = fits ? work.queue : [];
      this.order = work.order;
      this.base = { epoch: work.epoch, revision: work.revision };
      this.keep();
    }
  }

  private left(visit: string): PendingWork | null {
    try {
      const work = JSON.parse(this.options.store.read(visit) || 'null') as PendingWork | null;
      return Array.isArray(work?.queue) && Number.isSafeInteger(work.revision) ? work : null;
    } catch {
      return null;
    }
  }

  private write(visit: string, work: PendingWork | null): void {
    try {
      this.options.store.write(visit, work ? JSON.stringify(work) : '');
    } catch (error) {
      console.warn(error);
    }
  }
}
