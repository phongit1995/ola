import {
  _decorator,
  Color,
  instantiate,
  Label,
  Node,
  Prefab,
  Rect,
  ScrollView,
  Size,
  Sprite,
  SpriteFrame,
  UITransform,
  Vec2,
  view,
} from 'cc';
import { format } from '../../core/Format';
import { Ui } from '../../render/Ui';
import { AuthoredUiView } from '../shared/AuthoredUiView';
import type { PanelContext } from '../shared/PanelContext.types';
import { PANEL_BROWN } from '../shared/PanelPalette.constants';
import { inventoryLayout } from './InventoryLayout';
import { INVENTORY_LAYOUT, STOCK_TAB } from './InventoryLayout.constants';
import { softFace } from './SoftUi';
import { GRID_FRAME, STOCK_TAB_IDLE } from './SoftUi.constants';
import { StockCardView } from './StockCardView';
import { t } from '../../core/i18n/I18n';

const { ccclass, property } = _decorator;

const squareTops = new WeakMap<SpriteFrame, SpriteFrame>();

/** The recessed list artwork without its rounded top rows: square top corners under the tabs, rounded bottom. */
function squareTopFrame(frame: SpriteFrame): SpriteFrame {
  if (frame.rotated || frame.insetTop <= 0) return frame;
  let cut = squareTops.get(frame);
  if (!cut) {
    const r = frame.rect,
      top = frame.insetTop;
    cut = new SpriteFrame();
    cut.reset({
      texture: frame.texture,
      rect: new Rect(r.x, r.y + top, r.width, r.height - top),
      originalSize: new Size(r.width, r.height - top),
      offset: new Vec2(),
      isRotate: false,
      borderTop: 0,
      borderBottom: frame.insetBottom,
      borderLeft: frame.insetLeft,
      borderRight: frame.insetRight,
    });
    squareTops.set(frame, cut);
  }
  return cut;
}

/**
 * The native inventory layout is authored once; only item data and responsive bounds change.
 * Sizes are CSS pixels times the layout unit, like the livestock and factory dialogs.
 */
@ccclass('InventoryBodyView')
export class InventoryBodyView extends AuthoredUiView {
  @property(Prefab) stockCardPrefab: Prefab = null!;
  @property(Label) count: Label = null!;
  @property([Node]) tabs: Node[] = [];
  @property([Label]) tabTitles: Label[] = [];
  @property(SpriteFrame) activeTab: SpriteFrame = null!;
  @property(SpriteFrame) inactiveTab: SpriteFrame = null!;
  @property(Node) grid: Node = null!;
  @property(ScrollView) scroll: ScrollView = null!;
  @property(Node) preview: Node = null!;
  @property(Label) hint: Label = null!;
  @property(Node) quickSale: Node = null!;
  @property(Label) quickSaleTitle: Label = null!;
  private cells = new Map<string, StockCardView>();
  private gridFrame: SpriteFrame | null = null;

  /** A tab's picture on a child of its own, drawn smaller than the tab so that its corners are not stretched. */
  private tabFace(tab: Node, width: number, height: number, u: number): void {
    const source = tab.getComponent(Sprite)!,
      { scale, corner } = STOCK_TAB;
    let face = tab.getChildByName('Face');
    if (!face) {
      face = new Node('Face');
      face.layer = tab.layer;
      tab.insertChild(face, 0);
      face.addComponent(UITransform);
      const sprite = face.addComponent(Sprite);
      sprite.type = Sprite.Type.SLICED;
      sprite.sizeMode = Sprite.SizeMode.CUSTOM;
      source.enabled = false;
    }
    const frame = source.spriteFrame!;
    frame.insetTop = corner;
    face.getComponent(Sprite)!.spriteFrame = frame;
    face.getComponent(UITransform)!.setContentSize(width / scale, height / scale);
    face.setScale(scale * u, scale * u, 1);
  }

  render(ctx: PanelContext): void {
    this.begin(ctx.ui);
    const { state, game } = ctx,
      frame = view.getFrameSize(),
      layout = inventoryLayout(ctx.app.width, frame.width, frame.height),
      { unit: u, width: w, height: h, contentWidth } = layout;
    this.place(this.node, 0, 0, w, h, u);
    this.preview.active = false;
    const tab = state.inventoryTab === 'goods' ? 'goods' : 'raw';
    const total = Object.values(ctx.farm.inventory).reduce((sum, count) => sum + count, 0);
    this.count.node.active = !layout.short;
    if (!layout.short)
      this.text(this.count, t('stock.summary', { count: format(total) }), 0, layout.summaryY, contentWidth, 20, 13, u);
    const tabWidth = (contentWidth - 8) / 2;
    (['raw', 'goods'] as const).forEach((id, i) => {
      const node = this.tabs[i],
        units = game.stock(id).reduce((sum, item) => sum + game.quantity(item.key), 0);
      this.place(node, (i - 0.5) * (tabWidth + 8), layout.tabsY, tabWidth, layout.tabHeight, u);
      this.stateFrame(node.getComponent(Sprite)!, id === tab ? this.activeTab : this.inactiveTab);
      this.tabFace(node, tabWidth, layout.tabHeight, u);
      // Narrow phones shrink the title rather than letting it run past the tab.
      this.tabTitles[i].enableWrapText = false;
      this.tabTitles[i].overflow = Label.Overflow.SHRINK;
      this.text(
        this.tabTitles[i],
        `${t(id === 'raw' ? 'stock.raw' : 'stock.goods')} (${format(units)})`,
        0,
        1,
        tabWidth - 16,
        layout.tabHeight - 6,
        15,
        u,
        id === tab ? PANEL_BROWN : STOCK_TAB_IDLE
      );
      this.bind(ctx.ui, node, 'tab-' + id, () => {
        state.inventoryTab = id;
        ctx.render();
      });
    });
    // The list starts flush under the tabs with a square top; only its bottom corners stay rounded.
    const gridSprite = this.grid.getComponent(Sprite)!;
    this.gridFrame ??= gridSprite.spriteFrame;
    if (this.gridFrame) gridSprite.spriteFrame = squareTopFrame(this.gridFrame);
    const frameTop = layout.tabsY - layout.tabHeight / 2,
      frameBottom = layout.gridY - layout.gridHeight / 2 - INVENTORY_LAYOUT.gridFrameBottom;
    // Drawn at the shared frame scale and tinted like the open tab, so tab and list read as one sheet.
    this.place(this.grid, 0, (frameTop + frameBottom) / 2, contentWidth + 6, frameTop - frameBottom, u);
    const sheet = this.grid.getComponent(UITransform)!;
    sheet.setContentSize(sheet.width / GRID_FRAME.scale, sheet.height / GRID_FRAME.scale);
    this.grid.setScale(GRID_FRAME.scale, GRID_FRAME.scale, 1);
    gridSprite.color = GRID_FRAME.tint;
    // Owned items first, each group in catalog order.
    const items = game
        .stock(tab)
        .map((item, order) => ({ item, order, owned: game.quantity(item.key) > 0 }))
        .sort((a, b) => Number(b.owned) - Number(a.owned) || a.order - b.order)
        .map(entry => entry.item),
      { columns, cellWidth, rowHeight, gridHeight } = layout;
    const content = this.scroll.content!;
    this.place(this.scroll.node, 0, layout.gridY, contentWidth, gridHeight, u);
    this.place(content.parent!, 0, 0, contentWidth, gridHeight, u);
    this.place(
      content,
      -contentWidth / 2,
      gridHeight / 2,
      contentWidth,
      Math.max(gridHeight, Math.ceil(items.length / columns) * rowHeight),
      u
    );
    const keys = new Set(items.map(item => item.key));
    for (const [key, cell] of this.cells)
      if (!keys.has(key)) {
        cell.node.removeFromParent();
        cell.node.destroy();
        this.cells.delete(key);
      }
    items.forEach((item, i) => {
      let cell = this.cells.get(item.key);
      if (!cell) {
        const node = instantiate(this.stockCardPrefab);
        content.addChild(node);
        cell = node.getComponent(StockCardView)!;
        if (!cell) throw Error('StockCard.prefab thiếu StockCardView.');
        this.cells.set(item.key, cell);
      }
      cell.render(
        ctx,
        item,
        cellWidth * ((i % columns) + 0.5),
        -rowHeight * (Math.floor(i / columns) + 0.5),
        cellWidth,
        rowHeight,
        u
      );
    });
    // A short window drops the hint so whole rows still fit above the button.
    this.hint.node.active = !layout.short;
    if (!layout.short) this.text(this.hint, t('stock.hint'), 0, layout.hintY, w - 60, 20, 13, u);
    this.place(this.quickSale, 0, layout.buttonY, layout.buttonWidth, layout.buttonHeight, u);
    // The only button on this screen uses the primary green frame so it does not read as disabled.
    // It is drawn on a child at the shared frame scale, so its corners match the buttons of the other dialogs.
    this.quickSale.getComponent(Sprite)!.enabled = false;
    this.quickSale.getChildByName('Face')?.destroy();
    softFace(ctx, this.quickSale, 'green', layout.buttonWidth, layout.buttonHeight, u).setSiblingIndex(0);
    this.text(
      this.quickSaleTitle,
      t('stock.quickSale'),
      0,
      2,
      layout.buttonWidth - 20,
      layout.buttonHeight - 6,
      17,
      u,
      Color.WHITE
    );
    Ui.outline(this.quickSaleTitle);
    this.bind(ctx.ui, this.quickSale, 'inventory-sales', () => ctx.app.open('inventory-sales'));
    ctx.adoptScroll(this.scroll);
  }
}
