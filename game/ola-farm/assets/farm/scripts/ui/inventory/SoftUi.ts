import { Color, Label, Node, Sprite, view } from 'cc';
import { Ui } from '../../render/Ui';
import { formHeight, inventoryLayout } from './InventoryLayout';
import { PANEL_BROWN, PANEL_DISABLED } from '../shared/PanelPalette.constants';
import type { PanelContext } from '../shared/PanelContext.types';
import { FACE_SCALE } from './SoftUi.constants';
import { FRAME_CORNER } from '../../render/constants/Art.constants';
import { readable } from '../../render/Metrics';

/** Small-corner Golden Island buttons and cards for code-built panels in the warehouse frame (sale, diamonds). */

/** The warehouse layout for the current screen, shared by the sale and diamond dialogs. */
export function saleLayout(ctx: PanelContext) {
  const frame = view.getFrameSize();
  return inventoryLayout(
    ctx.app.width,
    frame.width,
    frame.height,
    formHeight(ctx.state.view, frame.width, frame.height)
  );
}

/** Labels built in code take the Golden Island face used by the warehouse, factory and livestock prefabs. */
export function goldenIsland(ctx: PanelContext, node: Node): void {
  const font = ctx.art.shopFont;
  if (font) for (const label of node.getComponentsInChildren(Label)) label.font = font;
}

/** A one-line label that shrinks rather than running into the frame border. */
export function fitLine(label: Label): void {
  label.enableWrapText = false;
  label.overflow = Label.Overflow.SHRINK;
}

/** One line in the first wording whose letters stay at `least` or larger; the last wording when none does. */
export function fitWording(label: Label, wordings: string[], least: number): void {
  fitLine(label);
  for (const wording of wordings) {
    label.string = wording;
    if (readable(label, least)) return;
  }
}

/** Island artwork behind a card or button, scaled like the factory's so its corners stay small. */
export function softFace(ctx: PanelContext, parent: Node, key: string, width: number, height: number, u: number): Node {
  const scale = FACE_SCALE * (FRAME_CORNER[key] ?? 1),
    face = ctx.art.island(parent, key, 0, 0, width / scale, height / scale, 'Face');
  face.setScale(scale * u, scale * u, 1);
  return face;
}

/**
 * A factory-style button in CSS pixels: green or white (`info`) artwork with small corners and a one-line title.
 * A button that cannot be pressed turns grey, as on every other panel.
 */
export function softButton(
  ctx: PanelContext,
  parent: Node,
  id: string,
  title: string,
  x: number,
  y: number,
  width: number,
  height: number,
  action: () => void,
  options: { enabled?: boolean; primary?: boolean; size?: number } = {}
): Node {
  const u = saleLayout(ctx).unit,
    enabled = options.enabled ?? true,
    primary = options.primary ?? false;
  const node = ctx.ui.node(parent, id, x * u, y * u, width * u, height * u);
  const face = softFace(ctx, node, primary ? 'green' : 'info', width, height, u);
  face.getComponent(Sprite)!.grayscale = !enabled;
  const label = ctx.ui.text(
    node,
    'Title',
    title,
    0,
    (primary ? 2 : 0) * u,
    (width - 12) * u,
    (height - 6) * u,
    (options.size ?? 15) * u,
    primary ? Color.WHITE : enabled ? PANEL_BROWN : PANEL_DISABLED
  );
  fitLine(label);
  if (primary) Ui.outline(label, enabled);
  return ctx.ui.bindButton(node, id, action, enabled);
}
