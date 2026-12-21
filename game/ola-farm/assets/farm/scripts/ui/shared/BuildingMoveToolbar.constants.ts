import { Color } from 'cc';

/** Design units; 88 is a full finger target on every phone. */
export const MOVE_TOOLBAR = { touch: 88, gap: 10, pad: 12, maxWidth: 1180, wideWidth: 1000, answerWidth: 190 } as const;
export const MOVE_TOOLBAR_COLOR = new Color(48, 70, 38, 238);
export const MOVE_ERROR_COLOR = new Color(255, 171, 158);
export const MOVE_MESSAGE_COLOR = new Color(242, 247, 208);
