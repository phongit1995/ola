import { _decorator, Component, Label, UITransform, Widget } from 'cc';
import { Ui } from '../../render/Ui';
import { stripScale } from '../../render/Metrics';
import {
  BOTTOM_MARGIN,
  LINE_FILL,
  LINE_SLACK,
  TOAST_HEIGHT,
  MAX_WIDTH,
  SIDE_MARGIN,
  TEXT_MARGIN,
} from './ToastView.constants';
import { PANEL_BROWN } from './PanelPalette.constants';

const { ccclass } = _decorator;

/** A cream card like those of the dialogs, above every panel, sized to its message and anchored above whatever owns the bottom. */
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
  private scale = 1;

  setup(ui: Ui, seconds = 4): void {
    this.seconds = seconds;
    this.label = ui.text(this.node, 'Text', '', 0, 0, MAX_WIDTH - TEXT_MARGIN, 38, 23, PANEL_BROWN);
    this.label.lineHeight = 28;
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
    const { label, canvasWidth, reservedRight } = this,
      scale = (this.scale = stripScale(canvasWidth));
    this.node.setScale(scale, scale, 1);
    const text = Ui.lineWidth(label, this.message),
      maxWidth = Math.min((canvasWidth - SIDE_MARGIN - reservedRight) / scale, MAX_WIDTH),
      room = maxWidth - TEXT_MARGIN,
      // Words do not fill a line to its end, so a full one counts a little early.
      lines = text <= room ? 1 : Math.ceil(text / (room * LINE_FILL)),
      // Lines of about the same length, so the last one is not a single word.
      width = Math.round(
        lines > 1 ? Math.min(room, (text / lines) * LINE_SLACK) + TEXT_MARGIN : text + TEXT_MARGIN + 2
      );
    this.height = TOAST_HEIGHT + (lines - 1) * label.lineHeight;
    label.string = this.message;
    label.node.getComponent(UITransform)!.setContentSize(width - TEXT_MARGIN, this.height - 14);
    this.node.getComponent(UITransform)!.setContentSize(width, this.height);
    this.widget.horizontalCenter = Math.min(0, canvasWidth / 2 - reservedRight - (width * scale) / 2);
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
    this.widget.bottom = Math.max(BOTTOM_MARGIN, centerFromBottom - (this.height * this.scale) / 2);
    this.widget.updateAlignment();
  }

  tick(dt: number): void {
    if (!this.node.active) return;
    this.remaining -= dt;
    if (this.remaining <= 0) this.hide();
  }
}
