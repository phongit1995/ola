/** The KEN form on a short screen: distances from the top of the card, at the lowest height it has to fit. */
export const SHORT_GEMS = {
  /** Below this height the tall form would run into its button. */
  below: 440,
  height: 296,
  wallets: 77,
  amount: 127,
  receive: 169,
  /** Part of the row the field takes; the quick amounts get the rest. */
  fieldShare: 0.4,
  /** A narrower card gives the quick amounts a row of their own. */
  rowWidth: 400,
  chipsRow: 50,
  /** Without that row, only as many quick amounts as keep this width stay beside the field. */
  minChip: 50,
  /** A card lower than `height` leaves out the wallets; the note still says what is missing. */
  bareHeight: 228,
  walletsRow: 54,
  /** Room the coin takes at the left end of a field too narrow to centre the amount. */
  coinRoom: 34,
  narrowField: 180,
} as const;

/** The most diamonds the server moves in one transfer. */
export const MAX_GEMS = 99_999;
