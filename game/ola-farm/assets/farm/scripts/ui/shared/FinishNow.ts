import { Color, Label, Node, Sprite, UITransform } from 'cc';
import { format } from '../../core/Format';
import { t } from '../../core/i18n/I18n';
import type { Art } from '../../render/Art';
import { Ui } from '../../render/Ui';
import { FINISH_NOW as F, FINISH_NOW_ICON } from './FinishNow.constants';

/**
 * What a finish-now button says: what it does over its diamond price, or only the price when it is drawn low.
 * `price` and `gem` are the button's own nodes and are reused on every render.
 */
export function layFinishNow(ui: Ui, art: Art, button: Node, price: Label, gem: Node, cost: number, u: number): void {
  const { width, height } = button.getComponent(UITransform)!,
    captioned = height >= F.height * u - 1,
    enabled = Ui.isEnabled(button),
    room = width - F.inset * 2 * u;
  let caption = button.getChildByName('BoostCaption')?.getComponent(Label) ?? null;
  caption ??= ui.text(button, 'BoostCaption', '', 0, 0, 1, 1, 12, Color.WHITE);
  caption.node.active = captioned;
  if (captioned) {
    caption.string = t('boost.finishJob');
    caption.fontSize = F.captionSize * u;
    caption.lineHeight = (F.captionSize + 3) * u;
    caption.enableWrapText = false;
    caption.overflow = Label.Overflow.SHRINK;
    caption.node.getComponent(UITransform)!.setContentSize(room, (F.captionSize + 3) * u);
    caption.node.setPosition(0, F.captionY * u);
    Ui.outline(caption, enabled);
  }
  price.string = format(cost);
  price.color = Color.WHITE;
  price.fontSize = F.priceSize * u;
  price.lineHeight = (F.priceSize + 3) * u;
  Ui.outline(price, enabled);
  gem.getComponent(Sprite)!.spriteFrame = art.frame(FINISH_NOW_ICON);
  gem.setScale(1, 1, 1);
  gem.getComponent(UITransform)!.setContentSize(F.gemSize * u, F.gemSize * u);
  ui.centerPair(price, gem, 0, (captioned ? F.priceY : 1) * u, F.gemGap * u, false, room);
}
