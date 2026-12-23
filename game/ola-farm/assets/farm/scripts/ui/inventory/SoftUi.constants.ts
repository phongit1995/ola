import { Color } from 'cc';

/** FactoryBody.prefab draws button artwork at this scale, which keeps corners small (about 14–20 CSS px). */
export const FACE_SCALE = 0.45;

/** The sheet under the stock list: the size of its corners, in layout units, and the yellow of the open tab. */
export const GRID_FRAME = { scale: 0.5, tint: new Color(255, 253, 216) } as const;
/** The title of the closed tab, on its darker paper. */
export const STOCK_TAB_IDLE = new Color(126, 82, 42);
