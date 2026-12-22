import type { StringKey } from '../../core/i18n/I18n.types';

/** How much of the next card shows when a row scrolls: its edge and lock, never part of its price. */
export const SHOP_PEEK = 0.32;
/** A card may lose this share of its width to fit one more in the row. */
export const SHOP_SQUEEZE = 0.2;

/** Scale of a card's artwork per CSS pixel: its 92-pixel corners become 13, like the cards of the other forms. */
export const SHOP_CARD_CORNER = 0.14;

/** Shorter shop card titles for machines whose full names do not fit, by machine type id. */
export const SHORT_MACHINE_NAMES: Readonly<Record<number, StringKey>> = {
  1071: 'shop.shortSugarMill',
  1019: 'shop.shortPieOven',
  1020: 'shop.shortPopcorn',
};
