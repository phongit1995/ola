import { _decorator, Graphics, Label, Node, Prefab, ScrollView } from 'cc';
import { ScrollCue } from '../../render/ScrollCue';
import { AuthoredUiView } from '../shared/AuthoredUiView';
import { SEED_TRAY } from './SeedTileView.constants';

const { ccclass, property } = _decorator;

/** Complete contextual seed strip and long-press detail card; all artwork is linked in the prefab. */
@ccclass('SeedPickerView')
export class SeedPickerView extends AuthoredUiView {
  @property(Prefab) tilePrefab: Prefab = null!;
  @property(Node) info: Node = null!;
  @property(Label) seedName: Label = null!;
  @property(Label) seedTime: Label = null!;
  @property(ScrollView) scroll: ScrollView = null!;
  @property(Node) selection: Node = null!;
  @property(Node) residentAction: Node = null!;
  @property(Node) rescueAction: Node = null!;
  @property tileSpacing = 146;

  resize(width: number, height: number, seeds: number, unit: number): void {
    this.place(this.node, 0, 0, width, height);
    const strip = width - SEED_TRAY.padding * 2,
      stripHeight = height - SEED_TRAY.rim * 2,
      shown = strip / SEED_TRAY.tile;
    // A strip that goes on ends in the middle of a tile, which says so better than its edge would.
    this.tileSpacing = seeds <= shown ? SEED_TRAY.tile : strip / (Math.floor(shown - SEED_TRAY.peek) + SEED_TRAY.peek);
    this.place(this.scroll.node, 0, 0, strip, stripHeight);
    this.place(this.scroll.content!.parent!, 0, 0, strip, stripHeight);
    this.place(this.scroll.content!, -strip / 2, 0, Math.max(strip, seeds * this.tileSpacing), stripHeight);
    this.place(this.info, 0, height / 2 + SEED_TRAY.infoGap + this.original(this.info).rect.w / 2, 236, 116);
    ScrollCue.attach(this.scroll, unit, 0);
    for (const action of [this.residentAction, this.rescueAction]) {
      const pose = this.original(action),
        graphics = action.getComponent(Graphics)!;
      graphics.clear();
      graphics.roundRect(-pose.rect.z / 2, -pose.rect.w / 2, pose.rect.z, pose.rect.w, 15);
      graphics.fill();
    }
  }
}
