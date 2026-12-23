import { HERD_BAR_HEIGHT, HERD_BAR_BOTTOM, STRIP_UNIT } from './constants/Metrics.constants';
import { Label, Vec2, view } from 'cc';
import { tapGuard } from './TapGuard';

/** Design units from the bottom of the canvas to the top of the herd quick bar at the current frame width. */
export function herdBarTop(designWidth: number): number {
  return ((HERD_BAR_HEIGHT + HERD_BAR_BOTTOM) * designWidth) / Math.max(1, view.getFrameSize().width);
}

/** Strips over the map are laid out in design units; on a narrower phone this keeps them the size they have at 390. */
export function stripScale(designWidth: number): number {
  return Math.max(1, designWidth / Math.max(1, view.getFrameSize().width) / STRIP_UNIT);
}

/** Ask the tap guard about a touch reported in design units; false means this tap must do nothing. */
export function acceptTap(key: string, point: Vec2): boolean {
  const unit = view.getVisibleSize().width / Math.max(1, view.getFrameSize().width);
  return tapGuard.accept(key, point.x, point.y, Date.now(), unit);
}

/**
 * Whether a shrinking label still draws its letters at `least` design units or more. The engine reports the drawn
 * size of a system-font label in the pixels of its texture, which a sharp screen makes finer than design units.
 */
export function readable(label: Label, least: number): boolean {
  label.updateRenderData(true);
  const across = view.getScaleX(),
    raster = Math.max(1, label.fontSize < 100 ? Math.min(across, 100 / label.fontSize) : across);
  return label.actualFontSize >= Math.floor(Math.min(label.fontSize, least) * raster);
}
