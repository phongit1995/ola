import { MOVE_TOOLBAR } from './BuildingMoveToolbar.constants';
import { PANEL_BROWN, PANEL_DISABLED, PANEL_ERROR, PANEL_MUTED } from './PanelPalette.constants';
import { BlockInputEvents, Button, Label, Node, Sprite } from 'cc';
import { BuildingMoveController } from '../../map/buildings/BuildingMoveController';
import { Ui } from '../../render/Ui';
import { stripScale } from '../../render/Metrics';
import { t } from '../../core/i18n/I18n';

export class BuildingMoveToolbar {
  readonly node: Node;
  private title: Label;
  private message: Label;
  private deselect: Node | null = null;
  constructor(
    parent: Node,
    ui: Ui,
    width: number,
    private controller: BuildingMoveController,
    direct: boolean,
    actions: { cancel(): void; finish(): void; cycle(delta: number): void }
  ) {
    const theme = ui.theme;
    ui.theme = 'island';
    const { touch, gap, pad, wideWidth, answerWidth } = MOVE_TOOLBAR,
      scale = stripScale(width),
      w = Math.min(MOVE_TOOLBAR.maxWidth, (width - 16) / scale),
      // A wide screen has little height to spare, so everything goes in one row there.
      wide = w >= wideWidth,
      h = direct ? 86 : wide ? touch + pad * 2 : touch * 2 + gap + pad * 2,
      arrowsX = w / 2 - pad - touch / 2,
      topY = h / 2 - pad - touch / 2,
      sides = touch + gap + (wide ? answerWidth + gap : 0),
      textWidth = direct ? w - 24 : w - (pad + sides) * 2,
      textY = direct ? 0 : topY;
    this.node = ui.art.framed(parent, 'material', 0, 0, w, h, 'BuildingMoveToolbar');
    this.node.setScale(scale, scale, 1);
    ui.align(this.node, { bottom: 8, centerX: 0 });
    this.title = ui.text(this.node, 'MoveTitle', '', 0, textY + 24, textWidth, 34, 27, PANEL_BROWN);
    this.message = ui.text(this.node, 'MoveMessage', '', 0, textY - 18, textWidth, 52, 22, PANEL_MUTED);
    this.message.lineHeight = 24;
    // The direct-drag hint must not intercept the pointer when the building crosses it.
    if (!direct) {
      this.node.addComponent(BlockInputEvents);
      const quiet = { variant: 'blue' } as const,
        cw = wide ? answerWidth : (w - pad * 2 - gap) / 2,
        answerX = wide ? arrowsX - touch / 2 - gap - cw / 2 : (cw + gap) / 2,
        answerY = wide ? topY : topY - touch - gap;
      ui.button(this.node, 'move-prev', '‹', -arrowsX, topY, touch, touch, () => actions.cycle(-1), {
        ...quiet,
        fontSize: 40,
      });
      ui.button(this.node, 'move-next', '›', arrowsX, topY, touch, touch, () => actions.cycle(1), {
        ...quiet,
        fontSize: 40,
      });
      this.deselect = ui.button(
        this.node,
        'move-cancel',
        t('move.deselect'),
        -answerX,
        answerY,
        cw,
        touch,
        actions.cancel,
        quiet
      );
      ui.button(this.node, 'move-finish', t('move.done'), answerX, answerY, cw, touch, actions.finish);
    }
    ui.theme = theme;
    this.update();
  }
  update(): void {
    this.title.string = this.controller.title;
    this.message.string = this.controller.message;
    this.message.color = this.controller.error ? PANEL_ERROR : PANEL_MUTED;
    if (!this.deselect) return;
    const chosen = !!this.controller.selected;
    this.deselect.getComponent(Button)!.interactable = chosen;
    for (const face of this.deselect.getComponentsInChildren(Sprite)) face.grayscale = !chosen;
    this.deselect.getComponentInChildren(Label)!.color = chosen ? PANEL_BROWN : PANEL_DISABLED;
  }
}
