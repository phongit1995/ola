import { _decorator, Button, Component, Graphics, Label, Node, Sprite, UITransform } from 'cc';
import { orderedCrops } from '../../core/FarmGame';
import type { AppFacade } from '../shared/AppFacade.types';
import { t } from '../../core/i18n/I18n';
import { Ui } from '../../render/Ui';
import { FRAME_CORNER } from '../../render/constants/Art.constants';
import { FACE_SCALE } from '../inventory/SoftUi.constants';
import { PANEL_ERROR, PANEL_MUTED } from '../shared/PanelPalette.constants';
import {
  LAND_BARE_HEIGHT,
  LAND_BUTTON_GAP,
  LAND_BUTTON_HEIGHT,
  LAND_BUTTON_INSET,
  LAND_BUY_PAD,
  LAND_COIN_GAP,
  LAND_MAX_WIDTH,
  LAND_NARROW,
  LAND_PICTURE,
  LAND_TEXT_INSET,
  LAND_WIDE,
} from './LandPurchaseView.constants';
import type { LandPart } from './LandPurchaseView.types';

const { ccclass, property, executeInEditMode } = _decorator;

/** The complete land dialog is authored here in CSS pixels; binding changes text and state and fits the screen. */
@ccclass('LandPurchaseView')
@executeInEditMode
export class LandPurchaseView extends Component {
  @property(Node) card: Node = null!;
  @property(Label) title: Label = null!;
  @property(Label) ownership: Label = null!;
  @property(Label) offer: Label = null!;
  @property(Label) requirement: Label = null!;
  @property(Label) wallet: Label = null!;
  @property(Node) lock: Node = null!;
  @property(Node) coin: Node = null!;
  @property(Node) buyButton: Node = null!;
  @property(Sprite) buyFace: Sprite = null!;
  @property(Label) buyTitle: Label = null!;
  @property(Node) closeButton: Node = null!;
  @property(Node) laterButton: Node = null!;
  @property({ tooltip: 'Space kept between the card and screen edge, in screen pixels.' }) screenMargin = 12;

  private authored = new Map<Node, LandPart>();
  private text = new Map<
    Label,
    { fontSize: number; lineHeight: number; outlineWidth: number; width: number; height: number }
  >();
  /** The screen is too low for the picture. */
  private bare = false;
  private offerWidth = 0;
  private offerSize = 0;

  onEnable(): void {
    this.paintShield();
    this.node.on(Node.EventType.SIZE_CHANGED, this.paintShield, this);
  }

  onDisable(): void {
    this.node.off(Node.EventType.SIZE_CHANGED, this.paintShield, this);
  }

  private paintShield(): void {
    const graphics = this.node.getComponent(Graphics),
      size = this.node.getComponent(UITransform);
    if (!graphics || !size) return;
    graphics.clear();
    graphics.rect(-size.width / 2, -size.height / 2, size.width, size.height);
    graphics.fill();
  }

  private capture(node: Node): LandPart {
    let part = this.authored.get(node);
    if (!part) {
      const { width, height } = node.getComponent(UITransform)!;
      this.authored.set(node, (part = { x: node.position.x, y: node.position.y, width, height }));
    }
    return part;
  }

  /** Nine-slice art keeps its authored scale, and with it its corners; only its content grows. */
  private resize(node: Node, width: number, height: number): void {
    node.getComponent(UITransform)!.setContentSize(width / node.scale.x, height / node.scale.y);
  }

  /** Fit the card into the given CSS pixels. Returns the scale left over when even that is too large. */
  private arrange(maxWidth: number, maxHeight: number): number {
    const card = this.capture(this.card),
      wide = maxHeight < card.height && maxWidth >= LAND_WIDE.minWidth,
      width = Math.min(wide ? LAND_WIDE.width : LAND_MAX_WIDTH, maxWidth),
      bare = (this.bare = !wide && maxHeight < card.height),
      height = wide ? LAND_WIDE.height : bare ? LAND_BARE_HEIGHT : card.height,
      // Without the picture the text above it moves down and the offer moves up.
      closer = bare ? (card.height - height) / 2 : 0,
      part = (name: string) => this.card.getChildByName(name)!;
    this.card.getComponent(UITransform)!.setContentSize(width, height);
    for (const name of ['Frame', 'Paper']) {
      const node = part(name),
        own = this.capture(node);
      this.resize(
        node,
        width - card.width + own.width * node.scale.x,
        height - card.height + own.height * node.scale.y
      );
    }
    const title = this.capture(this.title.node),
      close = this.capture(this.closeButton);
    this.title.node.setPosition(title.x, title.y + (height - card.height) / 2);
    this.title.node.getComponent(UITransform)!.setContentSize(title.width + width - card.width, title.height);
    this.closeButton.setPosition(close.x + (width - card.width) / 2, close.y + (height - card.height) / 2);

    const pictureX = wide ? LAND_WIDE.picture - width / 2 : 0,
      shrink = wide ? LAND_WIDE.pictureScale : 1;
    for (const name of LAND_PICTURE) {
      const node = part(name),
        { x, y } = this.capture(node);
      if (node !== this.lock) node.active = !bare;
      node.setScale(shrink, shrink, 1);
      node.setPosition(pictureX + x * shrink, wide ? (y - LAND_WIDE.pictureFrom) * shrink + LAND_WIDE.pictureY : y);
    }
    for (const [name, y] of [
      ['Ownership', LAND_WIDE.ownershipY],
      ['BenefitPill', LAND_WIDE.benefitY],
      ['Benefit', LAND_WIDE.benefitY],
    ] as const) {
      const node = part(name),
        own = this.capture(node);
      node.active = !bare || name === 'Ownership';
      node.setPosition(own.x + pictureX, wide ? y : own.y - closer);
    }
    const half = width / 2 - LAND_WIDE.offerRight - LAND_WIDE.offerGap,
      offerX = wide ? width / 2 - LAND_WIDE.offerRight - half / 2 : 0,
      room = wide ? half : width - LAND_TEXT_INSET;
    for (const [node, y] of [
      [part('Eyebrow'), LAND_WIDE.eyebrowY],
      [this.offer.node, LAND_WIDE.offerY],
      [this.requirement.node, LAND_WIDE.requirementY],
      [this.wallet.node, LAND_WIDE.walletY],
    ] as const) {
      const own = this.capture(node);
      node.setPosition(own.x + offerX, wide ? y : own.y + (node.name === 'Eyebrow' ? -closer : closer));
      node.getComponent(UITransform)!.setContentSize(Math.min(own.width, room), own.height);
    }
    this.offerWidth = Math.min(this.capture(this.offer.node).width, room);
    const buy = this.capture(this.buyButton),
      later = this.capture(this.laterButton),
      row = width - (wide ? LAND_WIDE.buttonInset : LAND_BUTTON_INSET),
      laterWidth = wide ? LAND_WIDE.laterWidth : width < LAND_NARROW.below ? LAND_NARROW.laterWidth : later.width,
      buyWidth = row - laterWidth - LAND_BUTTON_GAP,
      buttonsY = wide ? LAND_WIDE.buttonsY : buy.y + closer;
    this.buyButton.setPosition((row - buyWidth) / 2, buttonsY);
    this.laterButton.setPosition((laterWidth - row) / 2, buttonsY);
    const corner = FACE_SCALE * FRAME_CORNER.green;
    this.buyFace.node.setScale(corner, corner, 1);
    this.resize(this.buyButton, buyWidth, LAND_BUTTON_HEIGHT);
    this.resize(this.buyFace.node, buyWidth, LAND_BUTTON_HEIGHT);
    this.resize(this.laterButton, laterWidth, LAND_BUTTON_HEIGHT);
    this.resize(this.laterButton.getChildByName('ButtonFace')!, laterWidth, LAND_BUTTON_HEIGHT);
    const buyTitle = this.capture(this.buyTitle.node);
    this.buyTitle.node.getComponent(UITransform)!.setContentSize(buyWidth - LAND_BUY_PAD, buyTitle.height);
    return Math.min(1, maxHeight / height);
  }

  /** Undo `sharpenText`, so the layout works with the sizes authored in the prefab. */
  private restoreText(): void {
    for (const [label, { fontSize, lineHeight, outlineWidth, width, height }] of this.text) {
      label.node.setScale(1, 1, 1);
      label.node.getComponent(UITransform)!.setContentSize(width, height);
      Object.assign(label, { fontSize, lineHeight, outlineWidth });
    }
  }

  /**
   * The card is authored in CSS pixels and scaled up, which would stretch letters drawn at 13 px. Draw them `times`
   * larger and scale each label back down.
   */
  private sharpenText(times: number): void {
    for (const label of this.card.getComponentsInChildren(Label)) {
      const { fontSize, lineHeight, outlineWidth } = label,
        area = label.node.getComponent(UITransform)!;
      const { width, height } = area;
      this.text.set(label, { fontSize, lineHeight, outlineWidth, width, height });
      label.fontSize = fontSize * times;
      label.lineHeight = lineHeight * times;
      label.outlineWidth = outlineWidth * times;
      label.node.setScale(1 / times, 1 / times, 1);
      area.setContentSize(width * times, height * times);
    }
  }

  present(app: AppFacade, id: number, screenWidth: number, screenHeight: number): void {
    const unit = app.width / Math.max(1, screenWidth);
    this.node.getComponent(UITransform)!.setContentSize(app.width, app.height);
    this.paintShield();
    this.restoreText();

    const game = app.game,
      fields = orderedCrops(game.state.plots),
      field = game.fieldUnlockOffer(id),
      belowLevel = game.progress.level < field.requiredLevel,
      available = field.unlocked && field.price !== null,
      affordable = available && game.state.coins >= field.price!,
      canBuy = app.session.canAct && affordable;
    const margin = this.screenMargin * 2,
      fit = this.arrange(screenWidth - margin, screenHeight - margin);
    this.card.setScale(unit * fit, unit * fit, 1);
    // Fixed wording authored in the prefab, rewritten for the player's language.
    for (const [label, key] of [
      [this.card.getChildByName('Eyebrow'), 'land.eyebrow'],
      [this.card.getChildByName('Benefit'), 'land.benefit'],
      [this.laterButton.getChildByName('Title'), 'land.later'],
    ] as const)
      label!.getComponent(Label)!.string = t(key);
    this.title.string = t('land.title', { number: fields.findIndex(plot => plot.id === id) + 1 });
    this.ownership.string = t('land.ownership', {
      open: fields.filter(plot => plot.unlocked).length,
      total: fields.length,
    });
    this.lock.active = !available && !this.bare;
    this.coin.active = available;
    this.offer.string = available
      ? t('common.coins', { coins: field.price! })
      : belowLevel
        ? t('common.needLevel', { level: field.requiredLevel })
        : field.reason;
    this.requirement.string = belowLevel
      ? t('land.yourLevel', { level: game.progress.level })
      : available
        ? t('land.moreLand')
        : t('land.inOrder');
    this.wallet.string = app.session.storageFailed
      ? t('land.saveFailed')
      : !app.session.canAct
        ? app.session.blockedMessage.replace(/\.$/, '')
        : available && !affordable
          ? t('land.missingCoins', { coins: field.price! - game.state.coins })
          : belowLevel && field.price !== null
            ? t('land.price', { coins: field.price })
            : t('land.balance', { coins: game.state.coins });
    this.wallet.color = app.session.canAct && available && !affordable ? PANEL_ERROR : PANEL_MUTED;
    if (available) {
      const { x, y } = this.offer.node.position;
      this.offerSize ||= this.offer.fontSize;
      this.offer.fontSize = this.offerSize;
      app.ui.centerPair(this.offer, this.coin, x, y, LAND_COIN_GAP, true, this.offerWidth);
    } else {
      this.offer.overflow = Label.Overflow.SHRINK;
      this.offer.node.getComponent(UITransform)!.setContentSize(this.offerWidth, this.capture(this.offer.node).height);
    }
    this.buyTitle.string = belowLevel
      ? t('land.levelTooLow')
      : !available
        ? t('land.cannotBuy')
        : !affordable
          ? t('land.notEnoughCoins')
          : t('land.buy');
    this.buyFace.grayscale = !canBuy;
    Ui.outline(this.buyTitle, canBuy);
    const bind = (node: Node, key: string, callback: () => void, enabled = true, answers = false): void => {
      node.off(Button.EventType.CLICK);
      app.ui.bindButton(node, key, callback, enabled, answers);
    };
    bind(
      this.buyButton,
      'confirm',
      () => app.act({ type: 'improve', plot: id }, 'Click 1', () => app.close()),
      canBuy,
      true
    );
    bind(this.closeButton, 'close-panel', () => app.close());
    bind(this.laterButton, 'cancel-confirm', () => app.close());
    this.sharpenText(Math.ceil(unit * fit));
  }
}
