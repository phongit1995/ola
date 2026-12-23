/** Distance an authored node keeps from the edges of the authored card, and its size. */
export interface AuthoredPose {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

export interface DialogPresentation {
  width: number;
  height: number;
  screenWidth: number;
  screenHeight: number;
  /** Size of the frame, title and close button relative to their authored size. */
  chrome: number;
  /** Scale of the whole card. */
  scale: number;
  title: string;
  /** Authored units the title keeps from both sides, when more than its own authored margin. */
  titleMargin?: number;
}
