import type { InventoryTab } from '../inventory/Inventory.types';
import type { ShopTab } from '../shop/Shop.types';
import type { Node } from 'cc';
import type { Art } from '../../render/Art';
import type { FarmGame } from '../../core/FarmGame';
import type { FarmState } from '../../core/types/StateTypes';
import type { AppFacade } from './AppFacade.types';
import type { PanelView } from './PanelView.types';
import type { Ui } from '../../render/Ui';

/** Selection carried between panels and across re-renders (resize, refresh). */
export interface PanelState {
  view: PanelView | '';
  shopTab: ShopTab;
  /** One-time source link; the shop scrolls its requested card into view. */
  shopItemId: string | null;
  machineTypeId: number;
  sourceRecipeId: number;
  selectedRecipeId: number;
  /** The recipe the player pinned and the machine it was pinned on; 0 and -1 without one. */
  pinnedRecipeId: number;
  pinnedMachineId: number;
  /** The ingredient whose sources were asked for; they are listed first. Empty for the whole recipe. */
  sourceItemKey: string;
  /** -1 means no return target; machine 0 is a valid persistent machine. */
  recipeReturnMachineId: number;
  recipeReturnRecipeId: number;
  factoryRecipesExpanded: boolean;
  machineId: number;
  penId: number;
  /** The pen the open workshop was reached from, for its back button; null when it was opened any other way. */
  feedPenId: number | null;
  saleKey: string;
  saleQuantity: number;
  /** Diamonds chosen in the KEN exchange form. */
  gemAmount: number;
  inventoryTab: InventoryTab;
  improveId: number | null;
  saveText: string;
}

export interface FooterOptions {
  /** Half of the row, for two buttons side by side; the whole row when omitted. */
  side?: 'left' | 'right';
  enabled?: boolean;
  /** White instead of green. */
  quiet?: boolean;
}

/** Everything a panel renderer needs; the host owns the card and the scroll list. */
export interface PanelContext {
  readonly app: AppFacade;
  readonly state: PanelState;
  readonly ui: Ui;
  readonly art: Art;
  readonly game: FarmGame;
  readonly farm: FarmState;
  readonly card: Node;
  readonly width: number;
  readonly height: number;
  readonly canAct: boolean;
  readonly speed: number;
  /** Scrollable content of the given height, placed inside the card; `aboveFooter` leaves room for `footer`. */
  list(contentHeight: number, aboveFooter?: boolean): Node;
  /** Button row at the bottom of the card. */
  footer(id: string, title: string, action: () => void, options?: FooterOptions): void;
  /** Register a per-tick label update (countdowns) that runs without re-rendering. */
  timer(update: () => void): void;
  /** Re-render the current panel after a local state change (tab, quantity). */
  render(): void;
  /** Adopt an existing scroll view so its offset survives re-renders. */
  adoptScroll(scroll: import('cc').ScrollView): void;
}

export interface PanelDefinition {
  title: string | ((ctx: PanelContext) => string);
  /** A short question fits its text; other panels fill the shared window. */
  size?: { readonly width: number; readonly height: number };
  /** Design-unit height the content needs, for a dialog that would otherwise leave empty paper; never above its size. */
  fitHeight?: (ctx: PanelContext) => number;
  /** The panel puts a back button in the title band. */
  back?: boolean;
  render(ctx: PanelContext): void;
}
