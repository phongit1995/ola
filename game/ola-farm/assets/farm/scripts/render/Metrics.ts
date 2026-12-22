import { HERD_BAR_HEIGHT, HERD_BAR_BOTTOM, STRIP_UNIT } from './constants/Metrics.constants';
import { view } from 'cc';

/** Design units from the bottom of the canvas to the top of the herd quick bar at the current frame width. */
export function herdBarTop(designWidth: number): number {
  return ((HERD_BAR_HEIGHT + HERD_BAR_BOTTOM) * designWidth) / Math.max(1, view.getFrameSize().width);
}

/** Strips over the map are laid out in design units; on a narrower phone this keeps them the size they have at 390. */
export function stripScale(designWidth: number): number {
  return Math.max(1, designWidth / Math.max(1, view.getFrameSize().width) / STRIP_UNIT);
}
