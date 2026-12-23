import { _decorator, Component, Graphics, Label, Node, Sprite, SpriteFrame, UITransform, view, Widget } from 'cc';
import { EDITOR } from 'cc/env';
import { GameSession } from '../../core/GameSession';
import { format, shortNumber } from '../../core/Format';
import { Ui } from '../../render/Ui';
import { stripScale } from '../../render/Metrics';
import { READABLE_TEXT } from '../shared/PanelRows.constants';
import type { HudActions } from './HudView.types';
import {
  HEADER_HEIGHT,
  HOST_HANDLE,
  HUD_TOUCH,
  MAP_HINT,
  NAVIGATION_TITLE,
  NAVIGATION_WIDTH,
  SETTINGS_GEAR,
  XP_SHORT_FROM,
  HUD_SHORT_FROM,
} from './HudView.constants';
import { t } from '../../core/i18n/I18n';

const { ccclass, property, executeInEditMode } = _decorator;

/**
 * Header after Golden Island's GameplayMainUI/PanelTop: avatar in its frame, the level star over the start of the XP
 * bar; coin box with its "+" top-up, gem box and the settings gear on the right; navigation bar at the bottom with the
 * hint strip above it. Everything is Widget-aligned to the root, so nothing is rebuilt on rotation.
 */
@ccclass('HudView')
@executeInEditMode
export class HudView extends Component {
  @property(Label) coins: Label = null!;
  @property(Label) diamonds: Label = null!;
  @property(Label) level: Label = null!;
  @property(Label) xp: Label = null!;
  /** Full-length XP fill sprite; its parent is the Mask clip whose width follows the level progress, like Unity's Slider. */
  @property(Sprite) xpFill: Sprite = null!;
  @property(Label) hint: Label = null!;
  @property(Label) stock: Label = null!;
  @property(Node) navigation: Node = null!;
  @property(Node) header: Node = null!;
  @property(Node) pauseButton: Node = null!;
  @property(Node) coinsPlusButton: Node = null!;
  @property(Node) gemsPlusButton: Node = null!;
  @property(Node) shopButton: Node = null!;
  @property(Node) inventoryButton: Node = null!;
  @property(Node) factoryButton: Node = null!;

  private hintPill: Node | null = null;
  private ui: Ui | null = null;
  /** Letter sizes of the prefab, and what each number box last showed. */
  private drawn = new Map<Label, number>();
  private written = new Map<Label, string>();

  setup(ui: Ui, actions: HudActions): void {
    if (
      ![
        this.coins,
        this.diamonds,
        this.level,
        this.xp,
        this.xpFill,
        this.hint,
        this.stock,
        this.navigation,
        this.header,
        this.pauseButton,
        this.coinsPlusButton,
        this.gemsPlusButton,
        this.shopButton,
        this.inventoryButton,
        this.factoryButton,
      ].every(Boolean)
    )
      throw Error('HUD chưa liên kết đủ node trong scene.');
    this.ui = ui;
    ui.bindButton(this.pauseButton, 'pause-menu', actions.pause);
    ui.bindButton(this.coinsPlusButton, 'coins-plus', () => actions.open('coins'));
    ui.bindButton(this.gemsPlusButton, 'gems-plus', () => actions.open('gems'));
    ui.bindButton(this.shopButton, 'shop', () => actions.open('shop'));
    ui.bindButton(this.inventoryButton, 'inventory', () => actions.open('inventory'));
    ui.bindButton(this.factoryButton, 'factory', () => actions.open('factory'));
    // The prefab carries the Vietnamese titles; the stock button's title is rewritten on every refresh.
    for (const [button, key] of [
      [this.shopButton, 'hud.shop'],
      [this.factoryButton, 'hud.factory'],
    ] as const)
      button.getChildByName('Title')!.getComponent(Label)!.string = t(key);
    this.layout();
  }

  onEnable(): void {
    this.layout();
    this.header?.on(Node.EventType.SIZE_CHANGED, this.layout, this);
  }
  onDisable(): void {
    this.header?.off(Node.EventType.SIZE_CHANGED, this.layout, this);
  }

  /** Letters over the map keep their size on a narrower phone; the wallets and the level group are Widget-anchored. */
  private layout(): void {
    if (!this.header || !this.hint) return;
    const scale = stripScale(this.header.getComponent(UITransform)!.width);
    for (const button of [this.shopButton, this.inventoryButton, this.factoryButton]) {
      const title = button?.getChildByName('Title');
      if (!title) continue;
      title.getComponent(Label)!.fontSize = title.getComponent(Label)!.lineHeight = NAVIGATION_TITLE.size * scale;
      title.getComponent(UITransform)!.height = NAVIGATION_TITLE.height * scale;
    }
    this.layoutNumbers();
    this.layoutWallets(scale);
    this.layoutGear();
    this.layoutHint();
  }

  /** The prefab's letters are large enough from 360 across; a narrower phone gets them raised to the smallest size. */
  private layoutNumbers(): void {
    if (EDITOR || !this.ui) return;
    const least = Math.ceil(READABLE_TEXT * this.unit);
    for (const label of [this.coins, this.diamonds, this.xp, this.level]) {
      if (!this.drawn.has(label)) this.drawn.set(label, label.fontSize);
      label.fontSize = Math.max(this.drawn.get(label)!, least);
    }
    this.written.clear();
  }

  /**
   * Small artwork, full finger targets: a whole wallet opens its top-up. The two stop where the next one starts, and
   * grow taller on a narrow phone, where the header itself is lower than a finger.
   */
  private layoutWallets(scale: number): void {
    if (EDITOR || !this.ui) return;
    for (const [button, [width, height, x, y]] of [
      [this.coinsPlusButton, HUD_TOUCH.coins],
      [this.gemsPlusButton, HUD_TOUCH.gems],
    ] as const)
      this.ui.touchArea(button, width, height * scale, x, y);
  }

  /** The first way of writing an amount that stays readable in its box; the last one when none does. */
  private write(label: Label, ways: string[]): void {
    const least = Math.min(label.fontSize, Math.ceil(READABLE_TEXT * this.unit)),
      key = ways[0] + least;
    if (this.written.get(label) === key) return;
    this.written.set(label, key);
    for (const way of ways) {
      label.string = way;
      label.updateRenderData(true);
      if (label.actualFontSize >= least) return;
    }
  }

  /** Design units per CSS pixel. */
  private get unit(): number {
    return this.header.getComponent(UITransform)!.width / Math.max(1, view.getFrameSize().width);
  }

  /** From the right edge of the screen to the left of the gear's finger target; what stands beside it starts there. */
  get settingsReach(): number {
    return (HOST_HANDLE.middleFromRight + SETTINGS_GEAR.touch / 2) * this.unit;
  }

  /** Under Ola's own button, in line with it, with a whole finger target on every phone. */
  private layoutGear(): void {
    const widget = this.pauseButton?.getComponent(Widget);
    if (EDITOR || !this.ui || !widget) return;
    const unit = this.unit,
      touch = SETTINGS_GEAR.touch * unit;
    widget.right = HOST_HANDLE.middleFromRight * unit - this.pauseButton.getComponent(UITransform)!.width / 2;
    widget.verticalCenter = HEADER_HEIGHT / 2 - (HOST_HANDLE.bottom + SETTINGS_GEAR.gap) * unit - touch / 2;
    widget.updateAlignment();
    this.ui.touchArea(this.pauseButton, touch, touch);
  }

  /** The hint on a dark pill of its own width, clear of the map buttons: over a building bare letters cannot be read. */
  private layoutHint(): void {
    const { hint } = this,
      canvas = this.header.getComponent(UITransform)!.width,
      scale = stripScale(canvas),
      widget = hint.getComponent(Widget)!;
    if (!this.hintPill) {
      this.hintPill = new Node('HintPill');
      this.hintPill.layer = hint.node.layer;
      hint.node.parent!.insertChild(this.hintPill, hint.node.getSiblingIndex());
      this.hintPill.addComponent(UITransform);
      this.hintPill.addComponent(Graphics);
      const under = this.hintPill.addComponent(Widget);
      under.isAlignBottom = true;
      under.bottom = widget.bottom;
      widget.isAlignLeft = widget.isAlignRight = false;
    }
    const pill = this.hintPill,
      graphics = pill.getComponent(Graphics)!,
      pad = MAP_HINT.pad * scale,
      height = MAP_HINT.height * scale,
      side = this.navigationVisible ? NAVIGATION_WIDTH : MAP_HINT.margin;
    pill.active = !!hint.string;
    if (!pill.active) return;
    hint.fontSize = MAP_HINT.size * scale;
    hint.lineHeight = hint.fontSize + 4;
    hint.enableWrapText = false;
    const width = Math.min(Ui.lineWidth(hint, hint.string) + 2, canvas - MAP_HINT.margin - side - pad * 2),
      x = Math.min(0, canvas / 2 - side - width / 2 - pad);
    hint.getComponent(UITransform)!.setContentSize(width, height);
    pill.getComponent(UITransform)!.setContentSize(width + pad * 2, height);
    for (const node of [hint.node, pill]) {
      node.setPosition(x, node.position.y);
      node.getComponent(Widget)!.updateAlignment();
    }
    graphics.clear();
    graphics.fillColor = MAP_HINT.color;
    graphics.roundRect(-width / 2 - pad, -height / 2, width + pad * 2, height, height / 2);
    graphics.fill();
  }

  refresh(session: GameSession): void {
    const s = session.game.state,
      p = session.game.progress,
      last = p.level >= (session.game.catalog.economy?.experience.curve.maxLevel ?? Infinity);
    // The boxes are as wide as six digits read well; a million and more is written short, and whole in the dialogs.
    const ways = (value: number): string[] => [
      shortNumber(value),
      shortNumber(value, HUD_SHORT_FROM, 1),
      shortNumber(value, HUD_SHORT_FROM, 0),
    ];
    this.write(this.coins, ways(s.coins));
    this.write(this.diamonds, ways(s.diamonds));
    this.level.string = String(p.level);
    const xp = (value: number): string => shortNumber(value, p.need >= XP_SHORT_FROM ? XP_SHORT_FROM : Infinity);
    if (last) this.write(this.xp, [t('hud.maxLevel')]);
    else
      this.write(this.xp, [
        `${xp(p.current)}/${xp(p.need)}`,
        `${shortNumber(p.current, 1000, 1)}/${shortNumber(p.need, 1000, 0)}`,
        `${Math.floor((p.current / p.need) * 100)}%`,
      ]);
    this.fillXp(last ? 1 : p.current / p.need);
    this.stock.string = t('hud.stock', { count: format(Object.values(s.inventory).reduce((n, v) => n + v, 0)) });
  }

  private fillXp(ratio: number): void {
    const clip = this.xpFill.node.parent,
      track = clip?.parent?.getComponent(UITransform),
      transform = clip?.getComponent(UITransform);
    if (!clip || !track || !transform) return;
    const visible = Math.max(0, Math.min(1, ratio)) * track.width;
    clip.active = visible >= 1;
    if (clip.active) transform.setContentSize(visible / clip.scale.x, transform.height);
  }

  setHint(text: string): void {
    if (text === this.hint.string && this.hintPill?.active === !!text) return;
    this.hint.string = text;
    this.layoutHint();
  }
  get navigationVisible(): boolean {
    return this.navigation.active;
  }
  /** The level star, reused by the level-up banner. */
  get starFrame(): SpriteFrame | null {
    return this.level.node.parent?.getChildByName('Star')?.getComponent(Sprite)?.spriteFrame ?? null;
  }
  setNavigationVisible(visible: boolean): void {
    this.navigation.active = visible;
  }
}
