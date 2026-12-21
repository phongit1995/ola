import { _decorator, Component, Graphics, Layers, Node, ScrollView, UITransform } from 'cc';
import { SCROLL_CUE, SCROLL_THUMB_COLOR, SCROLL_TRACK_COLOR } from './constants/ScrollCue.constants';

const { ccclass } = _decorator;

/**
 * A thin bar beside a list that does not fit: how much of it is on screen and where. It follows the list every frame
 * and redraws only when something moved; a list that fits shows none.
 */
@ccclass('ScrollCue')
export class ScrollCue extends Component {
  private scroll!: ScrollView;
  private graphics!: Graphics;
  private unit = 1;
  private offset: number = SCROLL_CUE.offset;
  private drawn = '';

  /** Safe to call on every render; `unit` is how many layout units make one CSS pixel. */
  static attach(scroll: ScrollView, unit: number, offset: number = SCROLL_CUE.offset): void {
    let node = scroll.node.getChildByName('ScrollCue');
    if (!node) {
      node = new Node('ScrollCue');
      node.layer = Layers.Enum.UI_2D;
      node.addComponent(UITransform).setContentSize(0, 0);
      scroll.node.addChild(node);
    }
    const cue = node.getComponent(ScrollCue) ?? node.addComponent(ScrollCue);
    cue.scroll = scroll;
    cue.graphics = node.getComponent(Graphics) ?? node.addComponent(Graphics);
    cue.unit = unit;
    cue.offset = offset;
    cue.draw();
  }

  protected lateUpdate(): void {
    this.draw();
  }

  private draw(): void {
    const { scroll, graphics, unit } = this,
      content = scroll?.content?.getComponent(UITransform),
      viewport = scroll?.content?.parent?.getComponent(UITransform);
    if (!content || !viewport) return;
    const sideways = scroll.horizontal,
      seen = sideways ? viewport.width : viewport.height,
      whole = sideways ? content.width : content.height,
      moved = scroll.getScrollOffset(),
      travel = whole - seen,
      at = travel > 0 ? Math.max(0, Math.min(1, (sideways ? -moved.x : moved.y) / travel)) : 0,
      across = (sideways ? viewport.height : viewport.width) / 2 + this.offset * unit,
      drawn = travel > unit ? [sideways, seen, whole, across, at.toFixed(4)].join() : '';
    if (drawn === this.drawn) return;
    this.drawn = drawn;
    graphics.clear();
    if (!drawn) return;
    const thick = SCROLL_CUE.thickness * unit,
      track = seen - SCROLL_CUE.inset * 2 * unit,
      thumb = Math.min(track, Math.max(SCROLL_CUE.minThumb * unit, (track * seen) / whole)),
      start = (track - thumb) * at;
    for (const [from, length, color] of [
      [0, track, SCROLL_TRACK_COLOR],
      [start, thumb, SCROLL_THUMB_COLOR],
    ] as const) {
      graphics.fillColor = color;
      if (sideways) graphics.roundRect(-track / 2 + from, -across - thick / 2, length, thick, thick / 2);
      else graphics.roundRect(across - thick / 2, track / 2 - from - length, thick, length, thick / 2);
      graphics.fill();
    }
  }
}
