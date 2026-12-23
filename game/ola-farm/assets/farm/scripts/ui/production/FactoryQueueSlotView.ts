import { PANEL_BROWN as brown, PANEL_ERROR as red, PANEL_GREEN as green } from '../shared/PanelPalette.constants';
import { _decorator, Color, Label, Layers, Node, Sprite, UITransform } from 'cc';
import { format } from '../../core/Format';
import { CANCEL_BADGE_SIZE, CANCEL_CLEAR, SLOT_FACE_SCALE, CANCEL_TOUCH_SIZE } from './FactoryQueueSlotView.constants';
import { QUEUE_BOOST, QUEUE_BUY, QUEUE_SLOT_GAP } from './FactoryLayout.constants';
import { layFinishNow } from '../shared/FinishNow';
import { Ui } from '../../render/Ui';
import { FRAME_CORNER } from '../../render/constants/Art.constants';
import { AuthoredUiView } from '../shared/AuthoredUiView';
import type { PanelContext } from '../shared/PanelContext.types';
import type { QueueSlotJob, QueueSlotSize } from './FactoryQueueSlotView.types';
import { PANEL_MUTED as muted } from '../shared/PanelPalette.constants';

const { ccclass, property } = _decorator;

@ccclass('FactoryQueueSlotView')
export class FactoryQueueSlotView extends AuthoredUiView {
  @property(Node) face: Node = null!;
  @property(Sprite) product: Sprite = null!;
  @property(Label) stateLabel: Label = null!;
  @property(Label) add: Label = null!;
  @property(Node) lock: Node = null!;
  @property(Label) price: Label = null!;
  @property(Node) coin: Node = null!;
  @property(Label) empty: Label = null!;
  /** Runtime-only extras, created once per slot and reused on every render. */
  private clock: Node | null = null;
  private cancel: Node | null = null;
  private boost: Node | null = null;
  private collect: Node | null = null;
  private buy: Node | null = null;

  /** Built once: a fully rounded island `info` face (drawn large, scaled down) and a bold red cross. */
  private cancelBadge(ctx: PanelContext): Node {
    const badge = new Node('Cancel');
    badge.layer = Layers.Enum.UI_2D;
    badge.addComponent(UITransform);
    this.node.addChild(badge);
    ctx.art.island(badge, 'info', 0, 0, 1, 1, 'Face');
    const mark = new Node('Mark');
    mark.layer = Layers.Enum.UI_2D;
    mark.addComponent(UITransform);
    badge.addChild(mark);
    const label = mark.addComponent(Label);
    label.string = '×';
    label.color = red;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    label.isBold = true;
    if (ctx.art.shopFont) label.font = ctx.art.shopFont;
    return badge;
  }

  /** Built once: the pens' green button. */
  private boostButton(ctx: PanelContext, name = 'Boost'): Node {
    const button = ctx.ui.node(this.node, name, 0, 0, 1, 1);
    ctx.art.island(button, 'green', 0, 0, 1, 1, 'Face');
    ctx.ui.text(button, 'Price', '', 0, 0, 1, 1, 12, Color.WHITE);
    ctx.art.plot(button, 'gemOutline', 0, 0, 1, 1, 'Gem');
    return button;
  }

  /** Lay a button along the foot of the card; returns its width in design units. */
  private layFoot(
    button: Node,
    width: number,
    height: number,
    look: { readonly height: number; readonly inset: number },
    unit: number
  ): number {
    const w = (width - QUEUE_BOOST.side * 2) * unit,
      h = look.height * unit,
      face = button.getChildByName('Face')!;
    button.setPosition(0, (-height / 2 + look.inset + look.height / 2) * unit);
    button.getComponent(UITransform)!.setContentSize(w, h);
    const scale = SLOT_FACE_SCALE * FRAME_CORNER.green * unit;
    face.getComponent(UITransform)!.setContentSize(w / scale, h / scale);
    face.setScale(scale, scale, 1);
    return w;
  }

  render(
    ctx: PanelContext,
    id: string,
    { width, height, content: size }: QueueSlotSize,
    unit: number,
    action: () => void,
    enabled: boolean,
    job: QueueSlotJob | null,
    locked: boolean,
    next: boolean,
    price: number,
    requiredLevel?: number,
    answers = false
  ): void {
    this.begin(ctx.ui);
    // Authored at 52 px; every part scales with the slot so larger slots stay proportional.
    const k = size / 52,
      // A job's picture and time move up to make room for its button.
      foot = job?.collect,
      top = job?.boost || foot ? (height - size) / 2 : 0;
    this.node.getComponent(UITransform)!.setContentSize(width * unit, height * unit);
    this.bind(ctx.ui, this.node, id, action, enabled, answers);
    this.skin(this.face, 0, 0, width, height, unit);
    this.product.node.active = !!job;
    this.stateLabel.node.active = !!job && !foot;
    this.add.node.active = locked && (next || !!requiredLevel);
    this.lock.active = locked && !next && !requiredLevel;
    // The one slot that can be bought next has a green button for its price, like the slots of a pen.
    const buying = locked && next && !requiredLevel;
    this.price.node.active = this.coin.active = locked && !buying;
    this.empty.node.active = !locked && !job;
    // Only the running job shows a time behind a clock; the others wait for it.
    const timed = job?.tone === 'running';
    this.clock ??= ctx.art.plot(this.node, 'clock', 0, 0, 1, 1, 'Clock');
    this.clock.active = timed;
    if (job) {
      // The product fills most of the slot; the time sits on a band along its bottom edge.
      this.icon(
        this.product,
        ctx.art,
        `assets/sprites/${job.image}.png`,
        0,
        top + (foot ? 0 : 7.5 * k),
        (foot ? 40 : 34) * k,
        unit
      );
      if (timed) this.place(this.clock, -size / 2 + 12 * k, top - 16 * k, 11 * k, (11 * k * 63) / 74, unit);
      this.text(
        this.stateLabel,
        job.label,
        timed ? 6 * k : 0,
        top - 16 * k,
        size - (timed ? 24 * k : 6),
        13 * k,
        10.5 * k,
        unit,
        job.tone === 'queued' ? brown : green
      );
      this.stateLabel.overflow = Label.Overflow.SHRINK;
    }
    this.collect ??= this.boostButton(ctx, 'Collect');
    this.collect.active = !!foot;
    if (job && foot) {
      const label = this.collect.getChildByName('Price')!.getComponent(Label)!,
        w = this.layFoot(this.collect, width, height, foot, unit);
      this.collect.getChildByName('Gem')!.active = false;
      this.collect.getChildByName('Face')!.getComponent(Sprite)!.grayscale = !enabled;
      label.string = job.label;
      label.fontSize = 13 * unit;
      label.lineHeight = 16 * unit;
      label.enableWrapText = false;
      label.overflow = Label.Overflow.SHRINK;
      label.node.setPosition(0, unit);
      label.node.getComponent(UITransform)!.setContentSize(w - 8 * unit, 18 * unit);
      Ui.outline(label, enabled);
    }
    // A queued job's round cream badge with a red "×" on the top-right corner, unlike the dialog's close button.
    // Tapping the slot itself never cancels.
    this.cancel ??= this.cancelBadge(ctx);
    this.cancel.active = !!job?.cancel;
    if (job?.cancel) {
      const d = CANCEL_BADGE_SIZE;
      this.cancel.setPosition((width / 2 - d / 2 + 6) * unit, (height / 2 - d / 2 + 6) * unit);
      this.cancel.getComponent(UITransform)!.setContentSize(d * unit, d * unit);
      const face = this.cancel.getChildByName('Face')!;
      face.getComponent(UITransform)!.setContentSize(d / SLOT_FACE_SCALE, d / SLOT_FACE_SCALE);
      face.setScale(SLOT_FACE_SCALE * unit, SLOT_FACE_SCALE * unit, 1);
      const mark = this.cancel.getChildByName('Mark')!.getComponent(Label)!;
      mark.fontSize = Math.ceil(24 * unit);
      mark.lineHeight = Math.ceil(26 * unit);
      mark.node.getComponent(UITransform)!.setContentSize(d * unit, d * unit);
      mark.node.setPosition(0, 2 * unit);
      // The finger target ends at the next slot and before the middle of this one, so a tap on the product never cancels.
      const edge = width / 2 + QUEUE_SLOT_GAP,
        target = Math.min(CANCEL_TOUCH_SIZE, edge - CANCEL_CLEAR),
        shift = (edge - target / 2 - (width / 2 - d / 2 + 6)) * unit;
      ctx.ui.touchArea(this.cancel, target * unit, target * unit, shift, shift);
      this.bind(ctx.ui, this.cancel, job.cancel.id, job.cancel.action, job.cancel.enabled);
    }
    this.boost ??= this.boostButton(ctx);
    this.boost.active = !!job?.boost;
    if (job?.boost) {
      const { id, price, look, action, enabled } = job.boost,
        w = this.layFoot(this.boost, width, height, look, unit);
      this.boost.getChildByName('Face')!.getComponent(Sprite)!.grayscale = !enabled;
      this.bind(ctx.ui, this.boost, id, action, enabled, true);
      // The card itself does nothing when a job is tapped, so the button borrows the part of it just above.
      ctx.ui.touchArea(this.boost, w, QUEUE_BOOST.touch * unit, 0, ((QUEUE_BOOST.touch - look.height) / 2) * unit);
      layFinishNow(
        ctx.ui,
        ctx.art,
        this.boost,
        this.boost.getChildByName('Price')!.getComponent(Label)!,
        this.boost.getChildByName('Gem')!,
        price,
        unit
      );
    }
    this.buy ??= this.boostButton(ctx, 'Buy');
    this.buy.active = buying;
    if (buying) {
      const w = this.layFoot(this.buy, width, height, QUEUE_BUY, unit),
        label = this.buy.getChildByName('Price')!.getComponent(Label)!,
        coin = this.buy.getChildByName('Gem')!;
      this.buy.getChildByName('Face')!.getComponent(Sprite)!.grayscale = !enabled;
      coin.getComponent(Sprite)!.spriteFrame = ctx.art.frame(ctx.art.data.ui.widgets.dollar.texture);
      coin.getComponent(UITransform)!.setContentSize(QUEUE_BUY.coin * unit, QUEUE_BUY.coin * unit);
      label.string = format(price);
      label.fontSize = QUEUE_BUY.size * unit;
      label.lineHeight = (QUEUE_BUY.size + 3) * unit;
      Ui.outline(label, enabled);
      ctx.ui.centerPair(label, coin, 0, unit, 3 * unit, false, w - 10 * unit);
    }
    this.text(
      this.add,
      requiredLevel ? `Lv ${requiredLevel}` : '+',
      0,
      buying ? (QUEUE_BUY.height + QUEUE_BUY.inset) / 2 : 10 * k,
      size - 4,
      24 * k,
      (requiredLevel ? 10 : 22) * k,
      unit,
      requiredLevel ? muted : green
    );
    this.place(this.lock, 0, 9 * k, 13 * k, 14.5 * k, unit);
    this.text(this.price, format(price), -6 * k, -13 * k, size - 16 * k, 16 * k, 10 * k, unit, muted);
    this.place(this.coin, size / 2 - 10 * k, -13 * k, 11 * k, 11 * k, unit);
    this.text(this.empty, '—', 0, 0, size - 8, 24 * k, 17 * k, unit);
  }
}
