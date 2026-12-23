import { _decorator, BitmapFont, Component, director, game, Game, macro, profiler, sys, view } from 'cc';
import { Art } from '../../render/Art';
import { applyDesignResolution } from '../layout/Layout';
import { clearPreparedFarm, stagePreparedFarm } from './PreparedFarm';
import { LoadingScreenView } from '../../ui/loading/LoadingScreenView';
import { olaLocale, requestOlaToken, watchOlaKen } from '../services/OlaBridge';
import { setLocale } from '../../core/i18n/I18n';
import { Ui } from '../../render/Ui';
import { bootNotice } from '../services/BootNotice';
import type { OlaTokenRequest } from '../services/OlaBridge.types';
import type { OpenedFarm } from './PreparedFarm.types';
import { FarmApi, uuid } from '../services/FarmApi';
import { pendingStore } from '../../core/AccountStorage';
import { catalogVersion } from '../../core/ServerCatalog';
import { FarmSync } from '../../core/online/FarmSync';
import { ServerClock } from '../../core/online/ServerClock';
import type { ConnectionIssue } from '../../core/types/OnlineTypes';

const { ccclass, property } = _decorator;

/** Loads resources from the authored Loading scene, then hands them to Farm exactly once. */
@ccclass('LoadingSceneController')
export class LoadingSceneController extends Component {
  @property(LoadingScreenView) screen: LoadingScreenView = null!;
  @property(BitmapFont) plotFont: BitmapFont = null!;
  @property(BitmapFont) walletFont: BitmapFont = null!;
  @property gameScene = 'Farm';

  readonly art = new Art();
  private hidden = false;
  private transferred = false;
  private request: OlaTokenRequest | null = null;

  onLoad(): void {
    // Every string and content name reads the language, so it is set before anything draws or loads.
    setLocale(olaLocale());
    try {
      if (!this.screen || !this.plotFont || !this.walletFont)
        throw Error('Loading.scene thiếu liên kết màn hình tải hoặc font.');
      profiler.hideStats();
      if (sys.isBrowser) view.setOrientation(macro.ORIENTATION_AUTO);
      applyDesignResolution();
      view.on('canvas-resize', this.resize, this);
      game.on(Game.EVENT_HIDE, this.onHide, this);
      game.on(Game.EVENT_SHOW, this.onShow, this);
      this.screen.setup(this.node);
      void this.loadFarm().catch(error => this.fail(error));
    } catch (error: unknown) {
      this.fail(error);
    }
  }

  private async loadFarm(): Promise<void> {
    watchOlaKen();
    // The token arrives while assets load; it only picks which account's save the farm opens.
    const request = (this.request = requestOlaToken());
    bootNotice()?.progress();
    await this.art.initialize({ plot: this.plotFont, wallet: this.walletFont }, progress => {
      bootNotice()?.progress();
      if (this.isValid && this.screen.isValid) this.screen.setProgress(progress);
    });
    if (!this.isValid) return;
    // Preloading resolves the authored map's dependencies without activating its GameApp or reading saves.
    await new Promise<void>((resolve, reject) => {
      director.preloadScene(
        this.gameScene,
        () => {},
        error => (error ? reject(error) : resolve())
      );
    });
    const owner = await this.pickAccount(request);
    if (!this.isValid) return;
    const online = owner ? await this.connect(owner) : null;
    if (!this.isValid) return;
    bootNotice()?.progress();
    stagePreparedFarm({
      art: this.art,
      account: owner,
      online,
      isHidden: () => this.hidden,
      complete: () => this.complete(),
      fail: error => this.fail(error),
    });
    // This existing Canvas covers the scene switch until Farm has bound the saved data to its views.
    director.addPersistRootNode(this.node);
    if (
      !director.loadScene(this.gameScene, error => {
        if (error) this.fail(error);
      })
    ) {
      this.fail(new Error(`Không thể mở scene ${this.gameScene}.`));
    }
  }

  /** Never opens the device farm for a player whose account is merely late; only the player can choose that. */
  private async pickAccount(request: OlaTokenRequest): Promise<string | null> {
    if (!request.hosted()) {
      request.cancel();
      return null;
    }
    const waiting = Symbol();
    const first = await Promise.race([request.account, request.unanswered.then(() => waiting)]);
    if (typeof first !== 'symbol' || !this.isValid) return typeof first === 'symbol' ? null : first;
    bootNotice()?.hold();
    const device = new Promise<null>(resolve =>
      this.screen.askAccount(new Ui(this.art), {
        retry: () => request.ask(),
        device: () => resolve(null),
      })
    );
    const chosen = await Promise.race([request.account, device]);
    request.cancel();
    if (this.isValid && this.screen.isValid) this.screen.setProgress({ phase: 'ready' });
    return chosen;
  }

  /** Opens the account's farm on the server, asking the player for as long as it cannot be opened. */
  private async connect(account: string): Promise<OpenedFarm | null> {
    const clock = new ServerClock(() => performance.now()),
      sync = new FarmSync({
        clock,
        transport: new FarmApi(account),
        catalogVersion: catalogVersion(this.art.data.data),
        store: pendingStore(sys.localStorage, account),
        newId: uuid,
      });
    while (this.isValid) {
      let issue: ConnectionIssue | null = 'lost';
      bootNotice()?.progress();
      try {
        issue = await sync.open();
      } catch (error) {
        console.warn(error);
      }
      if (!issue) return { sync, clock };
      if (!this.isValid) break;
      bootNotice()?.hold();
      const reason = issue;
      await new Promise<void>(again => this.screen.askReconnect(new Ui(this.art), reason, again));
      if (reason === 'outdated' || reason === 'signedOut') location.reload();
      if (this.isValid && this.screen.isValid) this.screen.setProgress({ phase: 'ready' });
    }
    return null;
  }

  private complete(): void {
    this.transferred = true;
    bootNotice()?.ready();
    director.removePersistRootNode(this.node);
    this.node.active = false;
    this.node.destroy();
  }

  private fail(error: unknown): void {
    console.error(error);
    clearPreparedFarm(this.art);
    this.request?.cancel();
    if (this.isValid && this.screen?.isValid) this.screen.showError();
    bootNotice()?.fail();
  }

  private resize(): void {
    applyDesignResolution();
  }
  private onHide(): void {
    this.hidden = true;
  }
  private onShow(): void {
    this.hidden = false;
  }

  onDestroy(): void {
    view.off('canvas-resize', this.resize, this);
    game.off(Game.EVENT_HIDE, this.onHide, this);
    game.off(Game.EVENT_SHOW, this.onShow, this);
    director.removePersistRootNode(this.node);
    clearPreparedFarm(this.art);
    this.request?.cancel();
    if (!this.transferred) this.art.dispose();
  }
}
