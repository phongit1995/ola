import { _decorator, Color, Label, Node, Sprite } from 'cc';
import type { StockItem } from '../../core/types/ItemTypes';
import { format } from '../../core/Format';
import { AuthoredUiView } from '../shared/AuthoredUiView';
import type { PanelContext } from '../shared/PanelContext.types';
import { stockIcon } from '../../render/Icons';
import { STOCK_NAME } from './InventoryLayout.constants';
import { PANEL_BROWN, PANEL_MUTED } from '../shared/PanelPalette.constants';
import { t } from '../../core/i18n/I18n';

const FULL = new Color(255, 255, 255, 255),
  FADED = new Color(255, 255, 255, 110);

const { ccclass, property } = _decorator;

/** One editable inventory cell, reused while its item remains in the selected category. */
@ccclass('StockCardView')
export class StockCardView extends AuthoredUiView {
  @property(Sprite) product: Sprite = null!;
  @property(Node) badge: Node = null!;
  @property(Label) count: Label = null!;
  @property(Label) itemName: Label = null!;

  /** Sizes are CSS pixels scaled by `unit`, matching the warehouse layout. */
  render(
    ctx: PanelContext,
    item: StockItem,
    x: number,
    y: number,
    columnWidth: number,
    rowHeight: number,
    unit: number
  ): void {
    this.begin(ctx.ui);
    this.place(this.node, x, y, columnWidth - 6, rowHeight - 6, unit);
    this.bind(ctx.ui, this.node, 'stock-' + item.key, () => {
      // Nothing to sell: say so instead of opening a form full of zeroes.
      if (!ctx.game.quantity(item.key)) {
        ctx.app.toast(t('stock.none', { name: item.name }));
        return;
      }
      ctx.state.saleKey = item.key;
      ctx.state.saleQuantity = 1;
      ctx.app.open('inventory-item');
    });
    // The name takes up to two lines at the bottom and the picture what is left above it.
    const nameHeight = STOCK_NAME.height,
      bottom = -rowHeight / 2 + 3,
      room = rowHeight - 6 - nameHeight,
      iconY = bottom + nameHeight + room / 2,
      badgeY = bottom + nameHeight + 11;
    this.icon(
      this.product,
      ctx.art,
      stockIcon(ctx.art, item),
      0,
      iconY,
      Math.min(STOCK_NAME.icon, room - 2, columnWidth - 26),
      unit
    );
    // Items not in stock stay visible for discovery but fade out and drop their badge.
    const count = ctx.game.quantity(item.key),
      digits = format(count).length,
      badgeWidth = Math.max(26, 14 + digits * (digits > 3 ? 7 : 8)),
      // A long count grows towards the middle, never over the edge of the card.
      badgeX = Math.min(columnWidth * 0.22, (columnWidth - 6) / 2 - 2 - badgeWidth / 2);
    this.product.color = count > 0 ? FULL : FADED;
    this.badge.active = this.count.node.active = count > 0;
    this.place(this.badge, badgeX, badgeY, badgeWidth, 26, unit);
    this.text(this.count, format(count), badgeX, badgeY, badgeWidth, 22, digits > 3 ? 11 : 13, unit);
    this.text(
      this.itemName,
      // A note in brackets takes the second line whole.
      item.name.replace(' (', '\n('),
      0,
      bottom + nameHeight / 2,
      columnWidth - 4,
      nameHeight,
      STOCK_NAME.size,
      unit,
      count > 0 ? PANEL_BROWN : PANEL_MUTED
    );
    this.itemName.enableWrapText = true;
    this.itemName.overflow = Label.Overflow.SHRINK;
    this.itemName.lineHeight = this.itemName.fontSize * STOCK_NAME.line;
  }
}
