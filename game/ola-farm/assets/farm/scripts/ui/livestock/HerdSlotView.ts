import { _decorator, Color, Label, Node, Sprite } from 'cc';
import { t } from '../../core/i18n/I18n';
import { Ui } from '../../render/Ui';
import { AuthoredUiView } from '../shared/AuthoredUiView';

const { ccclass, property } = _decorator;

/** One complete paid/locked resident slot. The card and its action remain authored across state changes. */
@ccclass('HerdSlotView')
export class HerdSlotView extends AuthoredUiView {
  @property(Sprite) face: Sprite = null!;
  @property(Label) number: Label = null!;
  @property(Label) status: Label = null!;
  @property(Node) portrait: Node = null!;
  @property(Node) lock: Node = null!;
  @property(Label) empty: Label = null!;
  @property(Sprite) product: Sprite = null!;
  @property(Node) actionButton: Node = null!;
  @property(Node) clockIcon: Node = null!;
  @property(Node) boostIcon: Node = null!;
  @property(Node) purchaseIcon: Node = null!;

  /** Says what the diamond price on the action button buys. */
  showBoostCaption(ui: Ui, visible: boolean, width: number, unit: number): void {
    let caption = this.actionButton.getChildByName('BoostCaption');
    if (!caption && !visible) return;
    caption ??= ui.text(this.actionButton, 'BoostCaption', '', 0, 0, 1, 1, 12, Color.WHITE).node;
    caption.active = visible;
    if (!visible) return;
    const label = caption.getComponent(Label)!;
    this.text(label, t('boost.finishJob'), 0, 10, width - 12, 18, 11, unit, Color.WHITE);
    Ui.outline(label, Ui.isEnabled(this.actionButton));
  }

  setState(locked: boolean, occupied: boolean, ready: boolean, working = false): void {
    this.lock.active = locked;
    this.empty.node.active = !locked && !occupied;
    this.portrait.active = occupied;
    this.product.node.active = occupied && ready;
    this.clockIcon.active = this.boostIcon.active = occupied && working;
    this.purchaseIcon.active = locked;
    const caption = this.actionButton.getChildByName('BoostCaption');
    if (caption && !working) caption.active = false;
  }
}
