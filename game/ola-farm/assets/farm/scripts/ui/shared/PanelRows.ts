import { Label, Node } from 'cc';
import { ink } from '../../render/constants/Ui.constants';
import type { Ui } from '../../render/Ui';
import { FOOTER_ROOM, LIST_CHROME } from './PanelHost.constants';
import { PANEL_ROW as R } from './PanelRows.constants';
import { PANEL_MUTED } from './PanelPalette.constants';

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
  return {
    title: line(id, title, R.titleY, R.titleSize),
    note: line(id + 'Note', note, R.noteY, R.noteSize, PANEL_MUTED),
  };
}
