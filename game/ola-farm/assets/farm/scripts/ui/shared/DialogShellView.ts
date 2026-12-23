import { _decorator, Component, Graphics, Label, Node, UITransform } from 'cc';
import { CloseButtonView } from './CloseButtonView';
import type { AuthoredPose, DialogPresentation } from './DialogShellView.types';

const { ccclass, property, executeInEditMode } = _decorator;

/**
 * The one frame, title band and close button of every dialog, authored in the prefab. Runtime only stretches it: each
 * part keeps its authored distance to the edges, so moving a part in the Inspector moves it in all dialogs.
 */
@ccclass('DialogShellView')
@executeInEditMode
export class DialogShellView extends Component {
  @property(Node) card: Node = null!;
  @property(Node) body: Node = null!;
  @property(Node) window: Node = null!;
  @property(Node) inset: Node = null!;
  @property(Label) title: Label = null!;
  @property(Node) closeButton: Node = null!;
  @property marginX = 42.5;
  @property marginY = 64;

  private authored = new Map<Node, AuthoredPose>();
  private authoredTitle = { fontSize: 0, lineHeight: 0 };
  private authoredFace = 0;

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

  private capture(): void {
    if (this.authored.size) return;
    const card = this.card.getComponent(UITransform)!;
    for (const node of [this.card, this.window, this.inset, this.title.node, this.closeButton]) {
      const { width, height } = node.getComponent(UITransform)!,
        { x, y } = node === this.card ? { x: 0, y: 0 } : node.position;
      this.authored.set(node, {
        left: card.width / 2 + x - width / 2,
        right: card.width / 2 - x - width / 2,
        top: card.height / 2 - y - height / 2,
        bottom: card.height / 2 + y - height / 2,
        width,
        height,
      });
    }
    this.authoredTitle = { fontSize: this.title.fontSize, lineHeight: this.title.lineHeight };
    this.authoredFace = this.closeButton.getComponent(CloseButtonView)!.face;
  }

  get authoredWidth(): number {
    this.capture();
    return this.authored.get(this.card)!.width;
  }
  get authoredHeight(): number {
    this.capture();
    return this.authored.get(this.card)!.height;
  }

  /** Fill the card between the authored margins; the picture scales as a whole so its corners keep their shape. */
  private stretch(node: Node, width: number, height: number, chrome: number): void {
    const { left, right, top, bottom } = this.authored.get(node)!;
    node.setPosition(((left - right) * chrome) / 2, ((bottom - top) * chrome) / 2);
    node.setScale(chrome, chrome, 1);
    node.getComponent(UITransform)!.setContentSize(width / chrome - left - right, height / chrome - top - bottom);
  }

  present({
    width,
    height,
    screenWidth,
    screenHeight,
    chrome,
    scale,
    title,
    titleMargin = 0,
  }: DialogPresentation): void {
    this.capture();
    this.node.getComponent(UITransform)!.setContentSize(screenWidth, screenHeight);
    this.paintShield();
    for (const node of [this.card, this.body]) node.getComponent(UITransform)!.setContentSize(width, height);
    this.card.setScale(scale, scale, 1);
    this.stretch(this.window, width, height, chrome);
    this.stretch(this.inset, width, height, chrome);

    const heading = this.authored.get(this.title.node)!;
    this.title.node.setPosition(
      ((heading.left - heading.right) * chrome) / 2,
      height / 2 - (heading.top + heading.height / 2) * chrome
    );
    this.title.node
      .getComponent(UITransform)!
      .setContentSize(
        width - Math.max(heading.left + heading.right, titleMargin * 2) * chrome,
        heading.height * chrome
      );
    this.title.fontSize = this.authoredTitle.fontSize * chrome;
    this.title.lineHeight = this.authoredTitle.lineHeight * chrome;
    this.title.string = title;

    const close = this.authored.get(this.closeButton)!;
    this.closeButton.setPosition(
      width / 2 - (close.right + close.width / 2) * chrome,
      height / 2 - (close.top + close.height / 2) * chrome
    );
    this.closeButton.getComponent(UITransform)!.setContentSize(close.width * chrome, close.height * chrome);
    this.closeButton.getComponent(CloseButtonView)!.paint(this.authoredFace * chrome);
    // Keep the hit target above the dialog body.
    this.closeButton.setSiblingIndex(this.closeButton.parent!.children.length - 1);
  }
}
