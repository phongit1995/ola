import type { PanelView } from './PanelView.types';

export const AUTHORED_BODIES: ReadonlySet<PanelView> = new Set<PanelView>(['factory', 'livestock', 'inventory']);

/** Lowest content edge above the bottom of the window: the coloured rim plus a margin on the paper. */
export const FOOTER_BOTTOM = 60;
/** Footer buttons keep this distance to the sides of the window. */
export const FOOTER_INSET = 65;
/** Between the list and the footer buttons, and between two footer buttons. */
export const FOOTER_GAP = 16;
