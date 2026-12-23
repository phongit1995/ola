export interface TapPoint {
  x: number;
  y: number;
}

export interface TapArea extends TapPoint {
  id: number;
  w: number;
  h: number;
}
