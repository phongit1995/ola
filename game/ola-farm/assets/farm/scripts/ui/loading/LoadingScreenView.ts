import type { AccountQuestion, LoadingContentScale } from './LoadingScreenView.types';
import { _decorator, Component, Label, Node, Sprite, UITransform, view, Widget } from 'cc';
import type { ConnectionIssue } from '../../core/types/OnlineTypes';
import type { ArtLoadProgress } from '../../render/types/Art.types';
import { ACCOUNT_NOTE, ASK_AGAIN_SECONDS, STATUS } from './LoadingScreenView.constants';
import { t } from '../../core/i18n/I18n';
import type { Ui } from '../../render/Ui';
import { UI_THEMES } from '../../render/enums/UiTheme.enum';

const { ccclass, property } = _decorator;

/** Binds progress to the native scene artwork; all visuals and layout are authored in the Editor. */
@ccclass('LoadingScreenView')
export class LoadingScreenView extends Component {
  @property(Node) content: Node = null!;
  @property(Sprite) backdrop: Sprite = null!;
  @property(Sprite) landscape: Sprite = null!;
  @property(Sprite) farmMark: Sprite = null!;
  @property(Label) title: Label = null!;
  @property(Label) status: Label = null!;
  @property(Label) progressText: Label = null!;
  @property(Sprite) progressTrack: Sprite = null!;
  @property(Sprite) progressFill: Sprite = null!;

  private host: Node | null = null;
  private ratio: number | null = null;
  private travel = 0;
  private failed = false;
  private animate = true;
  private contentScale: LoadingContentScale | null = null;
  private question: Node | null = null;
  private note: Label | null = null;

  onEnable(): void {
    this.node.on(Node.EventType.SIZE_CHANGED, this.layout, this);
    this.layout();
  }

  onDisable(): void {
    this.node.off(Node.EventType.SIZE_CHANGED, this.layout, this);
    this.host?.off(Node.EventType.SIZE_CHANGED, this.fitParent, this);
  }

  setup(parent: Node = this.node.parent!): void {
    this.host?.off(Node.EventType.SIZE_CHANGED, this.fitParent, this);
    this.host = parent;
    if (this.node.parent !== parent) parent.addChild(this.node);
    this.node.setSiblingIndex(parent.children.length - 1);
    this.node.active = true;
    this.animate = !(globalThis as { matchMedia?: (q: string) => { matches: boolean } }).matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    parent.on(Node.EventType.SIZE_CHANGED, this.fitParent, this);
    this.fitParent();
    this.setProgress({ phase: 'data' });
  }

  setProgress(progress: ArtLoadProgress): void {
    if (this.failed) return;
    this.closeQuestion();
    this.status.string = t(STATUS[progress.phase]);
    if (progress.phase === 'ported' && Number.isFinite(progress.total) && progress.total > 0) {
      const total = Math.max(1, Math.floor(progress.total));
      const done = Math.max(0, Math.min(total, Math.floor(Number.isFinite(progress.done) ? progress.done : 0)));
      this.ratio = done / total;
      this.progressText.string = `${done} / ${total}`;
    } else {
      this.ratio = null;
      this.progressText.string = '';
    }
    this.updateProgress();
  }

  /** The host has not said who is playing. The two buttons take the place of the progress bar. */
  askAccount(ui: Ui, question: AccountQuestion): void {
    const box = this.ask(ui, t('loading.noAccount'), t('loading.deviceNote'));
    if (!box) return;
    // The host answers by itself or not at all; the button at least shows that it was asked.
    const retry = ui.button(box, 'account-retry', t('loading.askAgain'), -153, -36, 294, 100, () => {
      question.retry();
      const title = retry.getChildByName('Title')?.getComponent(Label);
      if (!title) return;
      title.string = t('loading.asking');
      this.scheduleOnce(() => {
        if (title.isValid) title.string = t('loading.askAgain');
      }, ASK_AGAIN_SECONDS);
    });
    ui.button(box, 'account-device', t('loading.playDevice'), 153, -36, 294, 100, () => question.device(), {
      variant: 'blue',
    });
  }

  /** The server did not open the farm. The button takes the place of the progress bar. */
  askReconnect(ui: Ui, issue: ConnectionIssue, again: () => void): void {
    const reload = issue === 'outdated' || issue === 'signedOut',
      note = issue === 'lost' ? t('loading.connectionNote') : t(`online.${issue}Body`);
    const box = this.ask(ui, t(`online.${issue}`), note);
    if (box) ui.button(box, 'reconnect', t(reload ? 'online.reload' : 'online.retry'), 0, -36, 294, 100, again);
  }

  private ask(ui: Ui, status: string, note: string): Node | null {
    if (this.failed) return null;
    this.closeQuestion();
    this.status.string = status;
    this.progressText.string = '';
    this.progressTrack.node.active = false;
    const { x, y } = this.progressTrack.node.position;
    ui.theme = UI_THEMES.Island;
    this.question = ui.node(this.content, 'AccountQuestion', x, y, 600, 200);
    const { size, height, top } = ACCOUNT_NOTE;
    this.note = ui.text(
      this.question,
      'AccountNote',
      note,
      0,
      top - height / 2,
      600,
      height,
      size,
      this.status.color.clone()
    );
    this.layoutNote();
    return this.question;
  }

  /** The frame shrinks with the screen and the letters with it; the explanation keeps a size that can be read. */
  private layoutNote(): void {
    const note = this.note;
    if (!note?.isValid) return;
    const pixels = this.content.worldScale.x * (view.getFrameSize().width / Math.max(1, view.getVisibleSize().width)),
      size = Math.max(ACCOUNT_NOTE.size, Math.ceil(ACCOUNT_NOTE.least / Math.max(0.01, pixels))),
      raised = size > ACCOUNT_NOTE.size,
      // Larger letters need a third line, which hangs under the two the frame was drawn for.
      height = raised ? (size + 7) * 3 : ACCOUNT_NOTE.height;
    note.fontSize = size;
    note.lineHeight = size + 7;
    note.verticalAlign = raised ? Label.VerticalAlign.TOP : Label.VerticalAlign.CENTER;
    note.node.getComponent(UITransform)!.setContentSize(600, height);
    note.node.setPosition(0, ACCOUNT_NOTE.top - (raised ? ACCOUNT_NOTE.raisedGap : 0) - height / 2);
  }

  private closeQuestion(): void {
    this.question?.destroy();
    this.question = null;
    this.progressTrack.node.active = true;
  }

  showError(message = t('loading.reload')): void {
    this.closeQuestion();
    this.failed = true;
    this.status.string = t('loading.failed');
    this.progressText.string = message;
    this.progressTrack.node.active = false;
  }

  update(dt: number): void {
    if (!this.animate || this.failed || this.ratio !== null) return;
    this.travel = (this.travel + dt * 0.55) % 2;
    this.updateProgress();
  }

  private fitParent(): void {
    const size = this.host?.getComponent(UITransform);
    if (!size) return;
    this.node.setPosition((0.5 - size.anchorX) * size.width, (0.5 - size.anchorY) * size.height);
    this.node.getComponent(UITransform)!.setContentSize(size.width, size.height);
    this.layout();
  }

  private layout(): void {
    if (!this.content) return;
    const size = this.node.getComponent(UITransform)!,
      body = this.content.getComponent(UITransform)!;
    const scale = Math.max(0.1, Math.min(1, (size.width - 64) / body.width, (size.height - 64) / body.height));
    this.contentScale ??= { x: this.content.scale.x, y: this.content.scale.y };
    this.content.setScale(scale * this.contentScale.x, scale * this.contentScale.y, 1);
    for (const sprite of [this.backdrop, this.landscape, this.progressFill])
      sprite?.node.getComponent(Widget)?.updateAlignment();
    this.layoutNote();
  }

  private updateProgress(): void {
    if (!this.progressFill) return;
    this.progressFill.fillStart = this.ratio === null ? 0.76 * (1 - Math.abs(1 - this.travel)) : 0;
    this.progressFill.fillRange = this.ratio ?? 0.24;
  }
}
