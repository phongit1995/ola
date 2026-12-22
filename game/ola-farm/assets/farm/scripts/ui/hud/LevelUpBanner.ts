import {
  _decorator,
  Color,
  Component,
  Font,
  Label,
  Node,
  Sprite,
  SpriteFrame,
  tween,
  UITransform,
  Vec3,
  Widget,
} from 'cc';
import { t } from '../../core/i18n/I18n';
import { Art } from '../../render/Art';
import { Ui } from '../../render/Ui';
import { PANEL_BROWN, PANEL_ERROR, PANEL_MUTED } from '../shared/PanelPalette.constants';
import { LEVEL_UP } from './LevelUpBanner.constants';
import type { LevelUp } from './LevelUpBanner.types';

const { ccclass } = _decorator;

/** Width of `value` on one line in the label's own font; the label is left as it was. */
function lineWidth(label: Label, value: string): number {
  const box = label.node.getComponent(UITransform)!,
    { string, overflow } = label,
    { width, height } = box.contentSize;
  label.overflow = Label.Overflow.NONE;
  label.string = value;
  label.updateRenderData(true);
  const measured = box.width;
  label.overflow = overflow;
  label.string = string;
  box.setContentSize(width, height);
  return measured;
}

/** Drops in under the header when a level is reached: the new level, its diamonds and what it opened. Never blocks taps. */
@ccclass('LevelUpBanner')
export class LevelUpBanner extends Component {
  private ui!: Ui;
  private art!: Art;
  private star: SpriteFrame | null = null;
  private digits: Font | null = null;
  private widget!: Widget;
  private remaining = 0;
  /** The level on show; 0 while hidden. */
  level = 0;

  setup(ui: Ui, art: Art, star: SpriteFrame | null, digits: Font | null): void {
    this.ui = ui;
    this.art = art;
    this.star = star;
    this.digits = digits;
    this.widget = ui.align(this.node, { top: 0, centerX: 0 });
    this.node.active = false;
  }

  show({ level, gems, unlocks }: LevelUp, canvasWidth: number, motion: boolean): void {
    const { ui, art } = this,
      width = Math.min(LEVEL_UP.width, canvasWidth - LEVEL_UP.sideMargin),
      height = unlocks.length ? LEVEL_UP.height : LEVEL_UP.shortHeight,
      starX = -width / 2 + 22 + LEVEL_UP.star / 2,
      textLeft = starX + LEVEL_UP.star / 2 + 16,
      textWidth = width / 2 - 22 - textLeft,
      textX = textLeft + textWidth / 2;
    ui.clear(this.node);
    // The Widget measures the top edge from this node's own size.
    this.node.getComponent(UITransform)!.setContentSize(width, height);
    const card = art.card(this.node, 0, 0, width, height, 'Card');
    const line = (name: string, value: string, x: number, y: number, w: number, size: number, color: Color): Label => {
      const label = ui.text(card, name, value, x, y, w, size + 10, size, color);
      label.horizontalAlign = Label.HorizontalAlign.LEFT;
      return label;
    };
    if (this.star) {
      const star = ui.node(card, 'Star', starX, 2, LEVEL_UP.star, (LEVEL_UP.star * 48) / 52.8),
        sprite = star.addComponent(Sprite);
      sprite.sizeMode = Sprite.SizeMode.CUSTOM;
      sprite.spriteFrame = this.star;
    }
    const number = ui.text(card, 'Level', String(level), starX - 3, 3, LEVEL_UP.star * 0.6, 46, 38, Color.WHITE);
    if (this.digits) number.font = this.digits;
    number.enableOutline = true;
    number.outlineColor = PANEL_BROWN;
    number.outlineWidth = 3;
    const top = height / 2 - 38;
    line('Title', t('levelUp.title', { level }), textX, top, textWidth, 34, PANEL_ERROR);
    if (gems > 0) {
      art.plot(card, 'gem', textLeft + 13, top - 38, 28, 26, 'Gem');
      line('Gems', t('levelUp.gems', { count: gems }), textX + 18, top - 38, textWidth - 36, 25, PANEL_BROWN);
    }
    if (unlocks.length) {
      const names = unlocks.slice(0, LEVEL_UP.names),
        rest = unlocks.length - LEVEL_UP.names,
        last = names.pop()! + (rest > 0 ? t('levelUp.more', { count: rest }) : ''),
        // Everything but the last name; an empty start means the only name follows the caption itself.
        start = names.length ? names.join(', ') + ',' : '',
        say = (gap: string): string => t('levelUp.unlocked', { list: start ? start + gap + last : last });
      // Two lines, so a long list never shrinks out of reading size.
      const unlocked = line('Unlocks', say(' '), textX, top - 85, textWidth, 23, PANEL_MUTED);
      unlocked.lineHeight = 26;
      unlocked.node.getComponent(UITransform)!.height = 58;
      this.node.active = true;
      // The last name moves down whole, so its number is never left alone on the second line.
      if (
        start &&
        lineWidth(unlocked, say(' ')) > textWidth - LEVEL_UP.wrapSlack &&
        lineWidth(unlocked, t('levelUp.unlocked', { list: start })) <= textWidth - LEVEL_UP.wrapSlack
      )
        unlocked.string = say('\n');
    }
    this.level = level;
    this.node.active = true;
    this.remaining = LEVEL_UP.seconds;
    this.animate(card, motion);
  }

  private animate(card: Node, motion: boolean): void {
    if (!motion) return;
    card.setScale(0.7, 0.7, 1);
    tween(card)
      .to(0.28, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' })
      .start();
  }

  placeAt(top: number): void {
    this.widget.top = top;
    this.widget.updateAlignment();
  }

  hide(): void {
    this.remaining = this.level = 0;
    this.node.active = false;
  }

  tick(dt: number): void {
    if (!this.node.active) return;
    this.remaining -= dt;
    if (this.remaining <= 0) this.hide();
  }
}
