export interface AccountQuestion {
  retry(): void;
  /** Play the farm kept on this device, outside the account. */
  device(): void;
}

export interface LoadingContentScale {
  x: number;
  y: number;
}
