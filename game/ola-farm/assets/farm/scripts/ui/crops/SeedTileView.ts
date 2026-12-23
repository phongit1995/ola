import { format } from '../../core/Format';
import { SEED_COST_COLOR, SEED_FADED_COLOR, SEED_LOCKED_COLOR, SEED_TRAY } from './SeedTileView.constants';
import { _decorator, Color, instantiate, Label, Sprite, UITransform } from 'cc';
import { AuthoredUiView } from '../shared/AuthoredUiView';
import { PANEL_BROWN } from '../shared/PanelPalette.constants';
import { Art } from '../../render/Art';
import { Ui } from '../../render/Ui';

const { ccclass, property } = _decorator;

/** An Editor-authored hex seed card, including its seed image and coin price. */
@ccclass('SeedTileView')
export class SeedTileView extends AuthoredUiView {
  @property(Sprite) seed: Sprite = null!;
  @property(Sprite) coin: Sprite = null!;
  @property(Label) cost: Label = null!;
  private solid = false;
  private caption: Label | null = null;

  /** The tile's artwork is half see-through; laid over itself it hides the map behind the seed. */
  private solidify(): void {
    if (this.solid) return;
    this.solid = true;
    const face = this.node.getChildByName('SeedTileFace');
    if (face) for (let i = 0; i < 3; i++) this.node.insertChild(instantiate(face), 0);
  }

  render(
    ui: Ui,
    art: Art,
    id: string,
    name: string,
    source: string,
    price: number,
    enabled: boolean,
    action: () => void,
    requiredLevel?: number
  ): void {
    this.solidify();
    this.begin(ui);
    this.icon(this.seed, art, source, 0, SEED_TRAY.iconY, SEED_TRAY.icon);
    const { nameY, nameHeight, nameSize, tile } = SEED_TRAY;
    this.caption ??= ui.text(this.node, 'SeedCaption', '', 0, nameY, tile - 6, nameHeight, nameSize, PANEL_BROWN);
    this.caption.string = name;
    this.caption.enableWrapText = false;
    // Only the pictures fade, so the price or the level needed stays easy to read.
    this.seed.color = this.coin.color = enabled ? Color.WHITE : SEED_FADED_COLOR;
    const amount = requiredLevel ? `Lv ${requiredLevel}` : format(price),
      span = Math.max(24, amount.length * 17);
    this.text(
      this.cost,
      amount,
      requiredLevel ? 0 : -13,
      SEED_TRAY.priceY,
      span + 6,
      36,
      26,
      1,
      enabled ? SEED_COST_COLOR : SEED_LOCKED_COLOR
    );
    this.icon(this.coin, art, art.data.ui.widgets.dollar.texture, span / 2 + 2, SEED_TRAY.priceY, 26);
    this.coin.node.active = !requiredLevel;
    this.bind(ui, this.node, id, action, enabled, true);
    // The name under the tile belongs to it: a tap there is a tap on the seed.
    const box = this.node.getComponent(UITransform)!,
      top = box.height / 2,
      bottom = nameY - nameHeight / 2;
    ui.touchArea(this.node, box.width, top - bottom, 0, (top + bottom) / 2);
  }
}
