import type { PanelView } from './PanelView.types';
import { TOUCH_TARGET } from './ProductionTouch.constants';

export const AUTHORED_BODIES: ReadonlySet<PanelView> = new Set<PanelView>(['factory', 'livestock', 'inventory']);

/** Lowest content edge above the bottom of the window: the coloured rim plus a margin on the paper. */
export const FOOTER_BOTTOM = 60;
/** Footer buttons keep this distance to the sides of the window. */
export const FOOTER_INSET = 65;
/** Between the list and the footer buttons, and between two footer buttons. */
export const FOOTER_GAP = 16;
/** From the top of the window to a list. */
export const LIST_TOP = 110;
/** What a window needs around its list: the title band and the rim, and the footer buttons where it has them. */
export const LIST_CHROME = LIST_TOP + FOOTER_BOTTOM,
  FOOTER_ROOM = TOUCH_TARGET.designMinimum + FOOTER_GAP;
