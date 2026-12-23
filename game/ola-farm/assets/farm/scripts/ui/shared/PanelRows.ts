import { Label, Node, UITransform } from 'cc';
import { ink } from '../../render/constants/Ui.constants';
import { Ui } from '../../render/Ui';
import { FOOTER_ROOM, LIST_CHROME } from './PanelHost.constants';
import { PANEL_ROW as R } from './PanelRows.constants';
import { PANEL_MUTED } from './PanelPalette.constants';

/** Cards in a row of a list: two on a wide window, where one would be mostly empty. */
export const rowColumns = (width: number): number => (width < R.twoColumns ? 1 : 2);

/** Height of a window whose list ends on the edge of a row: all of them, or as many as the screen has room for. */
export function rowsHeight(available: number, head: number, count: number, footer: boolean): number {
  const around = LIST_CHROME + (footer ? FOOTER_ROOM : 0) + head,
    rows = Math.max(1, Math.min(count, Math.floor((available - around) / R.pitch)));
  return around + rows * R.pitch;
}

/** A row's name over a quieter note, both starting at `left`. */
export function rowText(
  ui: Ui,
  parent: Node,
  id: string,
  title: string,
  note: string,
  left: number,
  y: number,
  width: number
): { title: Label; note: Label } {
  const line = (name: string, value: string, offset: number, size: number, color = ink): Label => {
    const label = ui.text(parent, name, value, left + width / 2, y + offset, width, size + 12, size, color);
    label.horizontalAlign = Label.HorizontalAlign.LEFT;
    label.enableWrapText = false;
    return label;
  };
  const name = line(id, title, R.titleY, R.titleSize),
    under = line(id + 'Note', note, R.noteY, R.noteSize, PANEL_MUTED);
  // A name that would shrink out of reading size takes a second line, and the note moves down for it.
  if (title && Ui.lineWidth(name, title) > width * R.shrink) {
    name.enableWrapText = true;
    name.fontSize = R.wrapSize;
    name.lineHeight = R.wrapSize + 2;
    name.node.getComponent(UITransform)!.setContentSize(width, R.wrapSize * 2 + 10);
    name.node.setPosition(name.node.position.x, y + R.wrapTitleY);
    under.node.setPosition(under.node.position.x, y + R.wrapNoteY);
  }
  return { title: name, note: under };
}
