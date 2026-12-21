/** The page's own notice, defined in build-templates/web-mobile/index.ejs; absent in the Editor preview. */
export interface BootNoticePort {
  /** Loading moved on; the page speaks up only after a long silence. */
  progress(): void;
  /** Loading waits for the player, so silence is expected. */
  hold(): void;
  /** The farm is on screen. */
  ready(): void;
  /** Loading stopped; the page offers a reload, which an app's WebView has no other button for. */
  fail(): void;
}
