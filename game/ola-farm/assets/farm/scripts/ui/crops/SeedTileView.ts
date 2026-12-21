import { format } from '../../core/Format';
import { SEED_COST_COLOR, SEED_FADED_COLOR, SEED_LOCKED_COLOR } from './SeedTileView.constants';
import { _decorator, Color, instantiate, Label, Sprite } from 'cc';
import { AuthoredUiView } from '../shared/AuthoredUiView';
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
    source: string,
    price: number,
    enabled: boolean,
    action: () => void,
    requiredLevel?: number
  ): void {
    this.solidify();
    this.begin(ui);
    this.icon(this.seed, art, source, 0, 8, 70);
    // Only the pictures fade, so the price or the level needed stays easy to read.
    this.seed.color = this.coin.color = enabled ? Color.WHITE : SEED_FADED_COLOR;
    const amount = requiredLevel ? `Lv ${requiredLevel}` : format(price),
      span = Math.max(24, amount.length * 17);
    this.text(
      this.cost,
      amount,
      requiredLevel ? 0 : -13,
      -40.5,
      span + 6,
      36,
      26,
      1,
      enabled ? SEED_COST_COLOR : SEED_LOCKED_COLOR
    );
    this.icon(this.coin, art, art.data.ui.widgets.coin.texture, span / 2 + 2, -40.5, 26);
    this.coin.node.active = !requiredLevel;
    this.bind(ui, this.node, id, action, enabled);
  }
}
