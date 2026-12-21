import { _decorator, Component, Graphics, Label, UITransform, Widget } from 'cc';
import { Ui } from '../../render/Ui';
import { BOTTOM_MARGIN, TOAST_HEIGHT, MAX_WIDTH, SIDE_MARGIN } from './ToastView.constants';

const { ccclass } = _decorator;

/** A dark rounded snackbar above panels, sized to its message and anchored above whatever owns the bottom. */
@ccclass('ToastView')
export class ToastView extends Component {
  private label!: Label;
  private widget!: Widget;
  private remaining = 0;
  private seconds = 4;
  private message = '';
  private canvasWidth = 0;
  private reservedRight = 0;
  private height = TOAST_HEIGHT;

  setup(ui: Ui, seconds = 4): void {
    this.seconds = seconds;
    this.label = ui.text(this.node, 'Text', '', 0, 0, MAX_WIDTH - 24, 38, 23);
    this.widget = ui.align(this.node, { bottom: 0, centerX: 0 });
    this.node.active = false;
  }

  get visible(): boolean {
    return this.remaining > 0 && this.node.active;
  }
  get text(): string {
    return this.label.string;
  }

  show(message: string, canvasWidth: number): void {
    this.message = message;
    this.canvasWidth = canvasWidth;
    this.node.active = true;
    this.remaining = this.seconds;
    this.layout();
  }

  /** A message too long for one line takes a second one instead of shrinking out of reading size. */
  private layout(): void {
    const { label, canvasWidth, reservedRight } = this;
    label.fontSize = canvasWidth < 900 ? 21 : 23;
    label.lineHeight = label.fontSize + 5;
    const natural = 32 + this.message.length * label.fontSize * 0.56,
      maxWidth = Math.min(canvasWidth - SIDE_MARGIN - reservedRight, MAX_WIDTH),
      width = Math.round(Math.min(maxWidth, natural));
    this.height = TOAST_HEIGHT + (natural > maxWidth ? label.lineHeight : 0);
    label.string = this.message;
    label.node.getComponent(UITransform)!.setContentSize(width - 24, this.height - 4);
    const g = this.node.getComponent(Graphics)!;
    g.clear();
    g.roundRect(-width / 2, -this.height / 2, width, this.height, 10);
    g.fill();
    this.node.getComponent(UITransform)!.setContentSize(width, this.height);
    this.widget.horizontalCenter = Math.min(0, canvasWidth / 2 - reservedRight - width / 2);
  }

  hide(): void {
    this.remaining = 0;
    this.node.active = false;
    this.label.string = '';
  }

  /** Distance from the canvas bottom to the toast's center, and what to keep clear on the right, in design units. */
  placeAt(centerFromBottom: number, canvasWidth: number, reservedRight = 0): void {
    if (reservedRight !== this.reservedRight || canvasWidth !== this.canvasWidth) {
      this.reservedRight = reservedRight;
      this.canvasWidth = canvasWidth;
      if (this.node.active) this.layout();
    }
    this.widget.bottom = Math.max(BOTTOM_MARGIN, centerFromBottom - this.height / 2);
    this.widget.updateAlignment();
  }

  tick(dt: number): void {
    if (!this.node.active) return;
    this.remaining -= dt;
    if (this.remaining <= 0) this.hide();
  }
}
