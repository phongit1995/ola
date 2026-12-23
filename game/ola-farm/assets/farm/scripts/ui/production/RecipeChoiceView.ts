import { PANEL_BROWN, PANEL_MUTED } from '../shared/PanelPalette.constants';
import { _decorator, Color, Label, Node, Sprite } from 'cc';
import type { Recipe } from '../../core/types/ProductionTypes';
import { AuthoredUiView } from '../shared/AuthoredUiView';
import type { PanelContext } from '../shared/PanelContext.types';
import { INDUSTRY_LOCKED as RECIPE_LOCKED } from './ProductionBrowser.constants';

const { ccclass, property } = _decorator;

/** One reusable recipe choice; the parent owns the list and navigation. */
@ccclass('RecipeChoiceView')
export class RecipeChoiceView extends AuthoredUiView {
  @property(Node) face: Node = null!;
  @property(Node) selected: Node = null!;
  @property(Sprite) product: Sprite = null!;
  @property(Label) recipeName: Label = null!;

  render(
    ctx: PanelContext,
    recipe: Recipe,
    selected: boolean,
    /** Written after the name of a recipe that is not open yet; empty for an open one. */
    lockedNote: string,
    x: number,
    y: number,
    width: number,
    height: number,
    unit: number,
    choose: () => void
  ): void {
    this.begin(ctx.ui);
    const unlocked = !lockedNote;
    this.place(this.node, x, y, width, height, unit);
    this.bind(ctx.ui, this.node, 'select-recipe-' + recipe.id, choose);
    this.place(this.face, 0, 10, 72, (72 * 184) / 195, unit);
    this.place(this.selected, 0, 10, 72, (72 * 184) / 195, unit);
    this.selected.active = selected;
    this.icon(this.product, ctx.art, `assets/sprites/${recipe.image}.png`, 0, 12, 43, unit);
    this.product.color = unlocked ? Color.WHITE : RECIPE_LOCKED;
    this.text(
      this.recipeName,
      // Its own line: left to wrap, "Lv" parts from its number.
      unlocked ? recipe.name : `${recipe.name}\n${lockedNote.replace(/^ · /, '')}`,
      0,
      -34,
      width - 4,
      27,
      12,
      unit,
      unlocked ? PANEL_BROWN : PANEL_MUTED
    );
  }
}
