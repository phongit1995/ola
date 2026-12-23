import type { Theme, ButtonOptions, Alignment } from './types/Ui.types';
import {
  buttonInk,
  COUNT_OUTLINE,
  cream,
  disabledInk,
  GREEN_OUTLINE,
  GREY_OUTLINE,
  ink,
  islandInk,
} from './constants/Ui.constants';
import { runtimeConfig } from '../core/FarmRuntime';
import {
  Node,
  UITransform,
  Label,
  Color,
  EditBox,
  Graphics,
  Layers,
  ScrollView,
  Mask,
  Sprite,
  LabelOutline,
  Button,
  Widget,
} from 'cc';
import { Art } from './Art';
import { UiPrefabs } from './UiPrefabs';
import { UI_THEMES } from './enums/UiTheme.enum';
import { FarmButton } from './FarmButton';

/**
 * Small factory for code-built widgets. The caller chooses the skin for each screen,
 * and every tappable control registers under a stable ID for tests and diagnostics.
 */
export class Ui {
  prefabs!: UiPrefabs;
  controls = new Map<string, Node>();
  theme: Theme = UI_THEMES.Farm;
  constructor(public art: Art) {}

  node(parent: Node, name: string, x: number, y: number, w: number, h: number): Node {
    const n = new Node(name);
    n.layer = Layers.Enum.UI_2D;
    parent.addChild(n);
    n.setPosition(x, y);
    n.addComponent(UITransform).setContentSize(w, h);
    return n;
  }

  /** Anchor a node to its parent with a Widget and align it immediately so callers can read the resulting size. */
  align(node: Node, a: Alignment): Widget {
    const w = node.getComponent(Widget) ?? node.addComponent(Widget);
    w.alignMode = Widget.AlignMode.ON_WINDOW_RESIZE;
    if (a.top !== undefined) {
      w.isAlignTop = true;
      w.top = a.top;
    }
    if (a.bottom !== undefined) {
      w.isAlignBottom = true;
      w.bottom = a.bottom;
    }
    if (a.left !== undefined) {
      w.isAlignLeft = true;
      w.left = a.left;
    }
    if (a.right !== undefined) {
      w.isAlignRight = true;
      w.right = a.right;
    }
    if (a.centerX !== undefined) {
      w.isAlignHorizontalCenter = true;
      w.horizontalCenter = a.centerX;
    }
    if (a.centerY !== undefined) {
      w.isAlignVerticalCenter = true;
      w.verticalCenter = a.centerY;
    }
    w.updateAlignment();
    return w;
  }

  /** A node that always covers its parent. */
  fill(parent: Node, name: string): Node {
    const n = this.node(parent, name, 0, 0, 1, 1);
    this.align(n, { top: 0, bottom: 0, left: 0, right: 0 });
    return n;
  }

  box(
    parent: Node,
    name: string,
    x: number,
    y: number,
    w: number,
    h: number,
    color = new Color(69, 96, 42, 240),
    radius = 15
  ): Node {
    if (this.theme === 'town') return this.art.town(parent, 'paper', x, y, w, h, name);
    if (this.theme === 'island') return this.art.card(parent, x, y, w, h, name);
    const n = this.node(parent, name, x, y, w, h),
      g = n.addComponent(Graphics);
    g.fillColor = color;
    g.roundRect(-w / 2, -h / 2, w, h, radius);
    g.fill();
    return n;
  }

  text(
    parent: Node,
    name: string,
    text: string,
    x: number,
    y: number,
    width: number,
    height = 42,
    size = 24,
    color = cream
  ): Label {
    const n = this.node(parent, name, x, y, width, height),
      label = n.addComponent(Label);
    // A Label starts in auto-size mode and would replace the node's dimensions; fix overflow before the string.
    label.overflow = Label.Overflow.SHRINK;
    if (this.art.font) label.font = this.art.font;
    label.fontSize = size;
    label.lineHeight = size + 7;
    label.color = this.theme === 'island' && color === ink ? islandInk : color;
    label.string = text;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    n.getComponent(UITransform)!.setContentSize(width, height);
    return label;
  }

  button(
    parent: Node,
    id: string,
    title: string,
    x: number,
    y: number,
    w: number,
    h: number,
    action: () => void,
    options: ButtonOptions = {}
  ): Node {
    const enabled = options.enabled ?? true;
    if (this.theme === 'town')
      return this.townButton(parent, id, title, x, y, w, h, action, enabled, options.variant ?? 'green');
    if (this.theme === 'island') {
      if (options.icon) {
        const n = this.art.card(parent, x, y, w, h, id);
        this.item(n, options.icon, 0, 19, Math.min(w - 30, h - 54, 86), 'MenuIcon');
        const label = this.text(n, 'Title', title, 0, -h / 2 + 31, w - 24, 42, 23, ink);
        label.enableWrapText = false;
        label.overflow = Label.Overflow.SHRINK;
        return this.bindButton(n, id, action, enabled);
      }
      return this.islandButton(
        parent,
        id,
        title,
        x,
        y,
        w,
        h,
        action,
        enabled,
        options.variant === 'blue' ? 'card' : 'green',
        options.fontSize,
        options.answers
      );
    }
    const n = options.icon
      ? this.node(parent, id, x, y, w, h)
      : this.box(parent, id, x, y, w, h, enabled ? new Color(97, 121, 49) : new Color(125, 125, 107));
    if (options.icon) {
      this.art.image(n, options.icon, 0, title ? 10 : 0, w - 8, title ? h - 22 : h);
      if (title) this.text(n, 'Title', title, 0, -h / 2 + 10, w + 18, 25, 19);
    } else this.text(n, 'Title', title, 0, 0, w - 12, h - 4, 23);
    return this.bindButton(n, id, action, enabled);
  }

  /** Invisible hit area for controls whose artwork is drawn separately. */
  buttonArea(
    parent: Node,
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    action: () => void,
    enabled = true
  ): Node {
    return this.bindButton(this.node(parent, id, x, y, w, h), id, action, enabled);
  }

  townButton(
    parent: Node,
    id: string,
    title: string,
    x: number,
    y: number,
    w: number,
    h: number,
    action: () => void,
    enabled = true,
    skin = 'green'
  ): Node {
    const n = this.art.town(parent, skin, x, y, w, h, id);
    n.getComponent(Sprite)!.grayscale = !enabled;
    const label = this.text(n, 'Title', title, 0, 2, w - 24, h - 10, 23, Color.WHITE);
    const outline = label.node.addComponent(LabelOutline);
    outline.color = new Color(75, 87, 55);
    outline.width = 1.5;
    return this.bindButton(n, id, action, enabled);
  }

  islandButton(
    parent: Node,
    id: string,
    title: string,
    x: number,
    y: number,
    w: number,
    h: number,
    action: () => void,
    enabled = true,
    skin = 'green',
    fontSize = 25,
    answers = false
  ): Node {
    // Every second choice is white with a border, on every panel.
    const n = skin === 'card' ? this.art.card(parent, x, y, w, h, id) : this.art.framed(parent, skin, x, y, w, h, id);
    n.getComponentInChildren(Sprite)!.grayscale = !enabled;
    const primary = skin === 'green';
    const label = this.text(
      n,
      'Title',
      title,
      0,
      primary ? 4 : 1,
      w - 24,
      h - 12,
      fontSize,
      primary ? Color.WHITE : enabled ? buttonInk : disabledInk
    );
    if (primary) Ui.outline(label, enabled);
    return this.bindButton(n, id, action, enabled, answers);
  }

  /** The dark edge that keeps white letters readable on a green button, and on the grey one it turns into. */
  static outline(label: Label, enabled = true): void {
    label.enableOutline = true;
    label.outlineColor = enabled ? GREEN_OUTLINE : GREY_OUTLINE;
    label.outlineWidth = 2;
  }

  /** Width of `value` on one line in the label's own font; the label is left as it was. */
  static lineWidth(label: Label, value: string): number {
    const box = label.node.getComponent(UITransform)!,
      { string, overflow } = label,
      { width, height } = box.contentSize;
    label.overflow = Label.Overflow.NONE;
    label.string = value;
    label.updateRenderData(true);
    const measured = box.width;
    label.overflow = overflow;
    label.string = string;
    box.setContentSize(width, height);
    return measured;
  }

  /** A deep blue edge for the small white counts on the light blue pills. */
  static countOutline(label: Label): void {
    label.enableOutline = true;
    label.outlineColor = COUNT_OUTLINE;
    label.outlineWidth = 2;
  }

  /** Make a panel typeable: `text` and `placeholder` are its labels, placed by the field with a margin of a few units. */
  textField(node: Node, text: Label, placeholder: Label): EditBox {
    // Attach EditBox while the node is inactive so it adopts these labels instead of creating its own defaults.
    node.active = false;
    const edit = node.addComponent(EditBox);
    edit.textLabel = text;
    edit.placeholderLabel = placeholder;
    // EditBox places its labels by their top-left corner and stretches them over the field; centre the text inside.
    for (const label of [text, placeholder]) {
      label.node.getComponent(UITransform)!.setAnchorPoint(0, 1);
      label.horizontalAlign = Label.HorizontalAlign.CENTER;
      label.verticalAlign = Label.VerticalAlign.CENTER;
    }
    return edit;
  }

  item(parent: Node, source: string, x: number, y: number, size: number, name = 'Product'): Node {
    const texture = this.art.textures.get(source);
    if (!texture) throw Error(`Thiếu ảnh: ${source}`);
    const fit = size / Math.max(texture.width, texture.height);
    return this.art.image(parent, source, x, y, texture.width * fit, texture.height * fit, name);
  }

  /** Register either an authored control or a newly created button without replacing its artwork. */
  /** `answers`: while it is not enabled a tap still runs the action, so the player hears why it cannot be done. */
  bindButton(n: Node, id: string, action: () => void, enabled = true, answers = false): Node {
    const button = n.getComponent(FarmButton) ?? n.addComponent(FarmButton);
    button.dragSlop = runtimeConfig(this.art.data?.data).input.buttonDragSlop;
    button.transition = Button.Transition.NONE;
    button.interactable = enabled || answers;
    button.waiting = !enabled;
    button.guardKey = id;
    n.on(Button.EventType.CLICK, () => action());
    this.controls.set(id, n);
    return n;
  }

  /** Another name for the tap guard, for a control that does something else than its ID says. */
  guardAs(control: Node, key: string): void {
    const button = control.getComponent(FarmButton);
    if (button) button.guardKey = key;
  }

  /**
   * A larger invisible finger target for a control whose artwork stays small; it presses that control. `x` and `y`
   * move its middle away from the middle of the control. Safe to call on every render.
   */
  touchArea(control: Node, w: number, h: number, x = 0, y = 0): void {
    let area = control.getChildByName('TouchArea');
    if (!area) {
      area = this.node(control, 'TouchArea', x, y, w, h);
      const button = area.addComponent(FarmButton);
      button.dragSlop = runtimeConfig(this.art.data?.data).input.buttonDragSlop;
      button.transition = Button.Transition.NONE;
      button.guardFor = control;
      area.on(Button.EventType.CLICK, () => {
        if (control.getComponent(Button)?.interactable ?? true) control.emit(Button.EventType.CLICK);
      });
    }
    area.setPosition(x, y);
    area.getComponent(UITransform)!.setContentSize(w, h);
  }

  /**
   * Centre a one-line label and the picture before or after it as one group, by the width of the text. Letters shrink
   * when the group is wider than `maxWidth`.
   */
  centerPair(label: Label, icon: Node, x: number, y: number, gap: number, iconFirst = true, maxWidth = Infinity): void {
    label.enableWrapText = false;
    label.overflow = Label.Overflow.NONE;
    label.updateRenderData(true);
    const area = label.node.getComponent(UITransform)!,
      iconWidth = icon.getComponent(UITransform)!.width * icon.scale.x,
      room = maxWidth - iconWidth - gap;
    if (area.width > room) {
      label.fontSize = Math.floor((label.fontSize * room) / area.width);
      label.updateRenderData(true);
    }
    const textWidth = area.width,
      start = x - (iconWidth + gap + textWidth) / 2;
    icon.setPosition(start + (iconFirst ? iconWidth / 2 : textWidth + gap + iconWidth / 2), y);
    label.node.setPosition(start + (iconFirst ? iconWidth + gap : 0) + textWidth / 2, y);
  }

  static isEnabled(control: Node): boolean {
    const button = control.getComponent(Button);
    return !button || (button.interactable && !(button as FarmButton).waiting);
  }

  clear(node: Node): void {
    for (const child of [...node.children]) {
      child.removeFromParent();
      child.destroy();
    }
    // Hidden navigation is still registered while the contextual footer is open.
    for (const [id, n] of this.controls) if (!n.isValid || !n.parent || !n.scene) this.controls.delete(id);
  }

  scroll(parent: Node, width: number, height: number, contentHeight: number): { content: Node; scroll: ScrollView } {
    const root = this.node(parent, 'Scroll', 0, 0, width, height),
      scroll = root.addComponent(ScrollView);
    const viewport = this.node(root, 'Viewport', 0, 0, width, height);
    viewport.addComponent(Mask);
    const content = this.node(viewport, 'Content', -width / 2, height / 2, width, Math.max(height, contentHeight));
    content.getComponent(UITransform)!.setAnchorPoint(0, 1);
    scroll.content = content;
    scroll.horizontal = false;
    scroll.vertical = true;
    scroll.inertia = true;
    scroll.cancelInnerEvents = true;
    return { content, scroll };
  }
}
