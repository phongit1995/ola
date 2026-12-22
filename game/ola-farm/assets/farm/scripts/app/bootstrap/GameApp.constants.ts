import { HEADER_HEIGHT, NAVIGATION_TOP, NAVIGATION_WIDTH } from '../../ui/hud/HudView.constants';
import { PLOT_FOOTER_TOP } from '../../ui/crops/PlotFooter.constants';

export const MAP_INSET = {
  top: HEADER_HEIGHT,
  bottom: PLOT_FOOTER_TOP + 12,
  buttonsTop: NAVIGATION_TOP,
  buttonsWidth: NAVIGATION_WIDTH,
};

/** Toast center above navigation, the seed footer or a panel's footer buttons. */
export const TOAST_ABOVE_NAVIGATION = 148,
  TOAST_ABOVE_FOOTER = PLOT_FOOTER_TOP + 168,
  TOAST_ABOVE_PANEL = 24;

/** Actions that bring products in, which can meet the condition of a building or recipe. */
export const COLLECTS: ReadonlySet<string> = new Set(['collect', 'collectAll', 'collectAnimals']);
