import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formHeight,
  inventoryLayout,
  quickSaleList,
  shortSaleRow,
  shortSaleRows,
} from '../assets/farm/scripts/ui/inventory/InventoryLayout';
import { QUICK_SALE, SALE_ROW, SHORT_SALE } from '../assets/farm/scripts/ui/inventory/InventoryLayout.constants';

test('a short sale card shows the whole amount row and keeps what is paid clear of the button', () => {
  for (let width = 320; width <= 1280; width += 5)
    for (let height = 230; height < SHORT_SALE.below + 24; height += 3) {
      const card = inventoryLayout(width, width, height),
        half = card.contentWidth / 2 + 0.01,
        row = shortSaleRow(card.contentWidth),
        rows = shortSaleRows(card.height),
        at = `${width}×${height}`;
      const minus = row.stepperX - row.step,
        plus = row.stepperX + row.step;
      assert.ok(row.button >= SALE_ROW.minButton && row.max >= SALE_ROW.minButton, at);
      assert.ok(minus - row.button / 2 >= -half && row.maxX + row.max / 2 <= half, at);
      assert.ok(minus + row.button / 2 < row.stepperX - row.amount / 2, at);
      assert.ok(plus + row.button / 2 < row.maxX - row.max / 2, at);
      const buttonTop = card.height / 2 - card.buttonY - card.buttonHeight / 2;
      assert.ok(rows.reward + 14 <= buttonTop + 0.01, `${at}: ${rows.reward}`);
      assert.ok(rows.reward - rows.stepper >= 35, at);
      if (rows.text) assert.ok(rows.stepper - 22 >= rows.stock + 8, at);
    }
});

test('the warehouse shows whole rows, tall enough for a card, on every window', () => {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [480, 320],
    [667, 375],
    [844, 390],
    [1280, 720],
  ]) {
    const { gridHeight, rowHeight } = inventoryLayout(width, width, height),
      rows = gridHeight / rowHeight;
    assert.ok(Math.abs(rows - Math.round(rows)) < 1e-6, `${width}x${height} cuts a row`);
    assert.ok(rowHeight >= 74, `${width}x${height} has rows of ${rowHeight}`);
  }
});

test('the quick-sale window ends under a whole row', () => {
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [390, 844],
    [667, 375],
    [844, 390],
    [1280, 720],
  ]) {
    const form = inventoryLayout(width, width, height, formHeight('inventory-sales', width, height)),
      { row, top } = quickSaleList(form.contentWidth, form.short),
      rows = (form.height - top - QUICK_SALE.bottom) / row;
    assert.ok(rows >= 1 && Math.abs(rows - Math.round(rows)) < 1e-6, `${width}x${height} shows ${rows} rows`);
  }
});
