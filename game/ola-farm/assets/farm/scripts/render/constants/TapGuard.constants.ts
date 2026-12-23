/**
 * A second tap this soon and this close to the last one is the same decision, not a new one. A control that took the
 * place of the tapped one (feed turning into "finish now", the next row sliding under the finger) does not get it.
 */
export const REPEAT_TAP = {
  milliseconds: 450,
  /** CSS pixels between the two touches. */
  radius: 30,
};

/** What a tap on the map itself is called; buttons use their control ID. */
export const MAP_TAP = 'map';
