import { instantiate, Label } from 'cc';
import { InventoryBodyView } from './InventoryBodyView';
import { fitLine, fitWording, goldenIsland, saleLayout, softButton, softFace } from './SoftUi';
import { QUICK_SALE, SALE_ROW, SHORT_SALE } from './InventoryLayout.constants';
import { quickSaleList, shortSaleRow, shortSaleRows } from './InventoryLayout';
import { format, shortNumber } from '../../core/Format';
import { READABLE_TEXT } from '../shared/PanelRows.constants';
import { ink } from '../../render/constants/Ui.constants';
import { PANEL_MUTED } from '../shared/PanelPalette.constants';
import type { PanelContext, PanelDefinition } from '../shared/PanelContext.types';
import { stockIcon } from '../../render/Icons';
import { t } from '../../core/i18n/I18n';

/** Storage uses Golden Island category tabs and a recessed item grid. */
export const inventoryPanel: PanelDefinition = {
  title: () => t('stock.title'),
  render(ctx: PanelContext): void {
    let body = ctx.card.getComponentInChildren(InventoryBodyView);
    if (!body) {
      const node = instantiate(ctx.ui.prefabs.inventoryBody);
      ctx.card.addChild(node);
      body = node.getComponent(InventoryBodyView);
      if (!body) throw Error('InventoryBody.prefab thiếu InventoryBodyView.');
    }
    body.render(ctx);
  },
};

export const salePanel: PanelDefinition = {
  title: () => t('sell.title'),
  render(ctx: PanelContext): void {
    const { app, state, game, ui, card } = ctx,
      layout = saleLayout(ctx),
      { unit: u, height: h, contentWidth } = layout,
      item = game.item(state.saleKey);
    if (!item) {
      goldenIsland(ctx, card);
      return;
    }
    const count = game.quantity(item.key),
      quantity = Math.min(count, Math.max(1, state.saleQuantity));
    state.saleQuantity = quantity;
    // A short landscape window puts the text beside the picture and "Tối đa" beside the stepper; what is left above
    // the button spreads over the three rows.
    const top = h / 2,
      short = h < SHORT_SALE.below,
      rows = short
        ? shortSaleRows(h)
        : { text: true, image: 108, imageSize: 72, name: 166, stock: 192, stepper: 244, reward: 352 },
      row = short
        ? shortSaleRow(contentWidth)
        : { button: SALE_ROW.button, amount: SALE_ROW.amount, max: 180, step: 82, stepperX: 0, maxX: 0 },
      textX = short ? SHORT_SALE.textX : 0,
      textWidth = short ? contentWidth - SHORT_SALE.textX * 2 : contentWidth,
      stepperX = row.stepperX,
      stepperY = top - rows.stepper;
    if (rows.text) {
      ui.item(
        card,
        stockIcon(ctx.art, item),
        // Never past the left end of the rows below.
        short ? Math.max(SHORT_SALE.imageX, (rows.imageSize - contentWidth) / 2) * u : 0,
        (top - rows.image) * u,
        rows.imageSize * u
      );
      fitLine(
        ui.text(
          card,
          'SaleItem',
          item.name,
          textX * u,
          (top - rows.name) * u,
          textWidth * u,
          (short ? 24 : 28) * u,
          20 * u,
          ink
        )
      );
      fitLine(
        ui.text(
          card,
          'SaleStock',
          t('sell.stockAndPrice', { count: format(count), price: format(item.sellPrice) }),
          textX * u,
          (top - rows.stock) * u,
          textWidth * u,
          20 * u,
          13 * u,
          PANEL_MUTED
        )
      );
    }
    softFace(
      ctx,
      ui.node(card, 'SaleQuantityBox', stepperX * u, stepperY * u, row.amount * u, 44 * u),
      'material',
      row.amount,
      44,
      u
    );
    fitLine(
      ui.text(
        card,
        'SaleQuantity',
        format(quantity),
        stepperX * u,
        stepperY * u,
        (row.amount - 6) * u,
        36 * u,
        20 * u,
        ink
      )
    );
    const change = (next: number): void => {
      state.saleQuantity = Math.max(1, Math.min(count, next));
      ctx.render();
    };
    for (const [id, title, dx, next, enabled] of [
      ['sale-minus', '−', -row.step, quantity - 1, quantity > 1],
      ['sale-plus', '+', row.step, quantity + 1, quantity < count],
    ] as const)
      softButton(ctx, card, id, title, stepperX + dx, stepperY, row.button, 44, () => change(next), {
        enabled,
        size: 22,
      });
    softButton(
      ctx,
      card,
      'sale-max',
      t('sell.max', { count: format(count) }),
      row.maxX,
      short ? stepperY : top - 300,
      row.max,
      44,
      () => change(count),
      { enabled: quantity < count }
    );
    ui.text(
      card,
      'SaleReward',
      t('sell.receive', { coins: format(quantity * item.sellPrice) }),
      0,
      (top - rows.reward) * u,
      contentWidth * u,
      28 * u,
      20 * u,
      ink
    );
    // One green action, inset from the frame border like the factory footer.
    softButton(
      ctx,
      card,
      'sale-confirm',
      t('sell.confirm', { count: format(quantity) }),
      0,
      layout.buttonY,
      layout.buttonWidth,
      layout.buttonHeight,
      () => app.act({ type: 'sellItem', item: item.key, quantity }, 'Sao tien bay', () => app.open('inventory')),
      { enabled: ctx.canAct && quantity > 0, primary: true, size: 16 }
    );
    goldenIsland(ctx, card);
  },
};

/** Legacy quick-sale grid with per-item "sell one / sell all" buttons. */
export const quickSalePanel: PanelDefinition = {
  title: () => t('stock.quickSale'),
  render(ctx: PanelContext): void {
    const { app, state, game, ui, art, card, farm: s } = ctx,
      layout = saleLayout(ctx),
      { unit: u, height: h, contentWidth } = layout,
      { flat, columns, row: rowH, tabsTop, top: listTop } = quickSaleList(contentWidth, layout.short);
    // Only what can be sold right now; empty goods would only show disabled buttons.
    const items = game.items.filter(
      item => (state.inventoryTab === 'all' || item.tab === state.inventoryTab) && game.quantity(item.key) > 0
    );
    const tabs = [
      ['all', t('common.all')],
      ['raw', t('stock.raw')],
      ['goods', t('stock.goods')],
    ] as const;
    // Pill buttons as before, with the factory's smaller corners; green marks the selected filter.
    const tabWidth = (contentWidth - 8 * (tabs.length - 1)) / tabs.length;
    tabs.forEach(([id, title], i) =>
      softButton(
        ctx,
        card,
        'tab-' + id,
        title,
        (i - (tabs.length - 1) / 2) * (tabWidth + 8),
        h / 2 - tabsTop,
        tabWidth,
        44,
        () => {
          // Another group is another list; it opens at its first row.
          if (state.inventoryTab !== id) list.scroll.scrollToTop(0);
          state.inventoryTab = id;
          ctx.render();
        },
        { primary: state.inventoryTab === id, size: tabWidth < QUICK_SALE.tabRoomy ? 13 : 15 }
      )
    );
    const single = columns === 1,
      top = h / 2 - listTop,
      // Above the coloured rim, like the last row of every other list.
      bottom = -h / 2 + QUICK_SALE.bottom,
      cw = contentWidth / columns,
      // Ends on the edge of a row.
      listHeight = Math.max(1, Math.floor((top - bottom + 0.01) / rowH)) * rowH;
    const list = ui.scroll(card, contentWidth * u, listHeight * u, Math.ceil(items.length / columns) * rowH * u);
    list.scroll.node.setPosition(0, (top - listHeight / 2) * u);
    ctx.adoptScroll(list.scroll);
    const content = list.content;
    if (!items.length)
      ui.text(
        content,
        'StockEmpty',
        t('sell.nothing'),
        (contentWidth / 2) * u,
        -40 * u,
        contentWidth * u,
        30 * u,
        16 * u,
        PANEL_MUTED
      );
    items.forEach((item, i) => {
      const suffix = `${item.tab}-${item.legacyId ?? item.key}`,
        count = game.quantity(item.key);
      const x = cw * ((i % columns) + 0.5),
        y = -rowH / 2 - Math.floor(i / columns) * rowH;
      const cell = ui.node(content, 'StockItem', x * u, y * u, (cw - 8) * u, (rowH - 8) * u);
      softFace(ctx, cell, 'info', cw - 8, rowH - 8, u);
      // The name stops a gap short of the first button.
      const flatWidth = cw - 8 - QUICK_SALE.text - (QUICK_SALE.button + QUICK_SALE.gap) * 2 - QUICK_SALE.gap,
        textX = flat ? 4 - cw / 2 + QUICK_SALE.text + flatWidth / 2 : single ? 28 : 0,
        textWidth = flat ? flatWidth : single ? cw - 84 : cw - 16,
        iconX = flat ? 4 - cw / 2 + QUICK_SALE.icon : single ? -cw / 2 + 40 : 0,
        iconY = flat ? 0 : rowH / 2 - (single ? 38 : 34);
      ui.item(cell, stockIcon(art, item), iconX * u, iconY * u, 44 * u);
      const name = ui.text(
        cell,
        'StockLabel',
        `${item.name} × ${format(count)}`,
        textX * u,
        (flat ? 9 : rowH / 2 - (single ? 28 : 72)) * u,
        textWidth * u,
        20 * u,
        14 * u,
        ink
      );
      const price = ui.text(
        cell,
        'Price',
        t('sell.pricePerItem', { price: format(item.sellPrice) }),
        textX * u,
        (flat ? -11 : rowH / 2 - (single ? 50 : 94)) * u,
        textWidth * u,
        18 * u,
        12 * u,
        PANEL_MUTED
      );
      fitLine(name);
      fitLine(price);
      if (single) name.horizontalAlign = price.horizontalAlign = Label.HorizontalAlign.LEFT;
      const buttonY = flat ? 0 : -rowH / 2 + (single ? 30 : 34),
        buttonW = flat ? QUICK_SALE.button : (cw - (single ? 44 : 48)) / 2,
        pairX = flat ? cw / 2 - 4 - QUICK_SALE.gap - buttonW - 5 : 0;
      for (const [id, title, side, quantity, primary] of [
        [`sell-${suffix}`, t('sell.one'), -1, 1, true],
        [`sell-all-${suffix}`, t('sell.allFor', { coins: format(item.sellPrice * count) }), 1, count, false],
      ] as const)
        softButton(
          ctx,
          cell,
          id,
          title,
          pairX + side * (buttonW / 2 + 5),
          buttonY,
          buttonW,
          44,
          () => app.act({ type: 'sellItem', item: item.key, quantity }, 'Sao tien bay'),
          { enabled: ctx.canAct && count > 0, primary, size: 13 }
        );
    });
    // Same place as the warehouse summary, above the tabs.
    const summary = layout.short
      ? null
      : ui.text(
          card,
          'StockSummary',
          '',
          0,
          (h / 2 - QUICK_SALE.summaryTop) * u,
          // Clear of the round corners of the paper.
          (contentWidth - 20) * u,
          20 * u,
          12 * u,
          PANEL_MUTED
        );
    goldenIsland(ctx, card);
    // Measured in the font the line is drawn in, which the call above has just set.
    if (summary) {
      const stock = format(Object.values(s.inventory).reduce((n, v) => n + v, 0)),
        revenue = format(s.earned);
      fitWording(
        summary,
        [
          t('sell.stats', { stock, harvested: format(s.harvested), revenue }),
          t('sell.statsShort', { stock, revenue }),
          t('sell.statsLeast', { revenue: shortNumber(s.earned) }),
        ],
        READABLE_TEXT * u
      );
    }
  },
};
