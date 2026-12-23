import type { PlotBubbleKind } from './PlotBubbleView.types';
import { _decorator, Component, Label, Node, Sprite, UITransform } from 'cc';
import { Art } from '../../render/Art';
import { FarmGame } from '../../core/FarmGame';
import type { Plot } from '../../core/types/PlotTypes';
import type { BubbleActions } from './PlotBubbles.types';
import { seedIcon } from '../../render/Icons';
import { Ui } from '../../render/Ui';
import { t } from '../../core/i18n/I18n';
import { GROWING_TOUCH, READY_BUBBLE } from './PlotBubbles.constants';

const { ccclass, property } = _decorator;

/** Three complete authored states; binding changes content and actions, leaving the artwork editable. */
@ccclass('PlotBubbleView')
export class PlotBubbleView extends Component {
  @property(Node) locked: Node = null!;
  @property(Node) ready: Node = null!;
  @property(Node) growing: Node = null!;
  @property(Node) unlockButton: Node = null!;
  @property(Node) harvestButton: Node = null!;
  @property(Node) finishButton: Node = null!;
  @property(Node) cancelButton: Node = null!;
  @property(Sprite) cropIcon: Sprite = null!;
  @property(Label) amount: Label = null!;
  @property(Label) cropName: Label = null!;
  @property(Label) time: Label = null!;
  @property(Label) price: Label = null!;
  @property(Label) finishTitle: Label = null!;
  @property(Label) cancelTitle: Label = null!;
  private yields = 0;
  private compact: boolean | null = null;

  /** Called every frame; only a change touches the nodes. */
  setCompact(compact: boolean): void {
    if (compact === this.compact) return;
    this.compact = compact;
    this.amount.node.active = !compact && this.yields > 1;
    const scale = compact ? READY_BUBBLE.compactIconScale : 1;
    this.cropIcon.node.setScale(scale, scale, 1);
  }

  bind(ui: Ui, art: Art, game: FarmGame, plot: Plot, kind: PlotBubbleKind, actions: BubbleActions): void {
    this.locked.active = kind === 'locked';
    this.ready.active = kind === 'ready';
    this.growing.active = kind === 'growing';
    if (kind === 'locked') ui.bindButton(this.unlockButton, `unlock-${plot.id}`, () => actions.unlock(plot.id));
    else if (kind === 'ready') {
      const item = plot.crop === null ? null : game.farm(plot.crop);
      this.cropIcon.node.active = !!item;
      if (item) {
        const frame = art.frame(seedIcon(art, item)),
          box = this.cropIcon.node.getComponent(UITransform)!;
        const fit = Math.min(box.width / frame.width, box.height / frame.height);
        this.cropIcon.spriteFrame = frame;
        box.setContentSize(frame.width * fit, frame.height * fit);
      }
      this.yields = plot.snapshot?.output.quantity ?? 0;
      this.amount.string = 'x' + this.yields;
      this.compact = null;
      this.setCompact(false);
      ui.bindButton(this.harvestButton, `harvest-${plot.id}`, () => actions.harvest(plot.id));
    } else {
      this.cropName.string = plot.crop === null ? '' : (game.farm(plot.crop)?.name ?? '');
      this.finishTitle.string = t('boost.finishCrop');
      this.cancelTitle.string = t('boost.cancelCrop');
      const affordable = game.state.diamonds >= game.boostPrice(plot);
      ui.bindButton(this.finishButton, `finish-${plot.id}`, () => actions.finish(plot.id), affordable, true);
      this.finishButton.getComponent(Sprite)!.grayscale = !affordable;
      ui.bindButton(this.cancelButton, `cancel-${plot.id}`, () => actions.cancel(plot.id));
      ui.touchArea(this.finishButton, ...GROWING_TOUCH.finish);
      ui.touchArea(this.cancelButton, ...GROWING_TOUCH.cancel);
    }
  }
}
