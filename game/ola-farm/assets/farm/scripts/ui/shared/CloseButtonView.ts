import { _decorator, Component, Graphics, Node, UITransform } from 'cc';
import { CLOSE_BUTTON } from './CloseButtonView.constants';

const { ccclass, property, executeInEditMode } = _decorator;

/** The one close button of every dialog: a round red face under the white cross, drawn so it stays sharp at any size. */
@ccclass('CloseButtonView')
@executeInEditMode
export class CloseButtonView extends Component {
  @property(Node) cross: Node = null!;
  @property({ tooltip: 'Diameter of the red face; the touch target is the size of this node.' }) face = 62;

  onEnable(): void {
    this.paint(this.face);
  }

  paint(diameter: number): void {
    const graphics = this.getComponent(Graphics);
    if (!graphics || !this.cross) return;
    const radius = diameter / 2,
      { rim, face, shine, lip, inner, crossShare } = CLOSE_BUTTON;
    graphics.clear();
    graphics.fillColor = rim;
    graphics.circle(0, -radius * lip, radius);
    graphics.fill();
    graphics.fillColor = face;
    graphics.circle(0, 0, radius * inner);
    graphics.fill();
    graphics.fillColor = shine;
    graphics.ellipse(0, radius * 0.5, radius * 0.62, radius * 0.28);
    graphics.fill();
    this.cross.getComponent(UITransform)!.setContentSize(diameter * crossShare, diameter * crossShare);
  }
}
