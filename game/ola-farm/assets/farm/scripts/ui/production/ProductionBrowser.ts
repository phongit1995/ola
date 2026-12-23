import { Label, Sprite } from 'cc';
import { countdown, remainingSeconds } from '../../core/Countdown';
import { recipeInputs, recipeOutputs, cropItemKey, firstPenSite, penShopItem } from '../../core/FarmCatalog';
import { ink } from '../../render/constants/Ui.constants';
import type { PanelContext, PanelDefinition } from '../shared/PanelContext.types';
import { productionReturnLabel, returnToProduction } from './ProductionNavigation';
import { INDUSTRIES, INDUSTRY_LOCKED } from './ProductionBrowser.constants';
import { SOURCES_SIZE } from './SourcesLayout.constants';
import { FOOTER_ROOM, LIST_CHROME } from '../shared/PanelHost.constants';
import { PANEL_BROWN, PANEL_ERROR, PANEL_GREEN } from '../shared/PanelPalette.constants';
import { rowColumns, rowsHeight, rowText } from '../shared/PanelRows';
import { PANEL_ROW } from '../shared/PanelRows.constants';
import { TOUCH_TARGET } from '../shared/ProductionTouch.constants';
import type { SourceRow } from './ProductionBrowser.types';
import type { Recipe } from '../../core/types/ProductionTypes';
import type { ItemAmount } from '../../core/types/ItemTypes';
import { sourcesFit } from './SourcesLayout';
import { softFace } from '../inventory/SoftUi';
import { BACK_BUTTON, CSS_CHROME_SCALE, CSS_TITLE_TOP } from '../shared/DialogShellView.constants';
import { stockIcon } from '../../render/Icons';
import { t } from '../../core/i18n/I18n';

const builtMachines = ({ game, farm }: PanelContext) =>
  game.machineTypes.flatMap(type => farm.machines.filter(m => m.type === type.id));

/** The line over the list gives its room to the last row where that brings every workshop into view. */
function industriesHead(ctx: PanelContext): number {
  const list =
    LIST_CHROME + FOOTER_ROOM + Math.ceil(builtMachines(ctx).length / rowColumns(ctx.width)) * PANEL_ROW.pitch;
  return ctx.height >= list - 0.5 && ctx.height < list + INDUSTRIES.head - 0.5 ? 0 : INDUSTRIES.head;
}

/** Production navigation lists existing workshops; the shop owns construction offers. */
export const industriesPanel: PanelDefinition = {
  title: () => t('buildings.title'),
  fitHeight: ctx =>
    rowsHeight(ctx.height, industriesHead(ctx), Math.ceil(builtMachines(ctx).length / rowColumns(ctx.width)), true),
  render(ctx: PanelContext): void {
    const { app, state, game, ui, art } = ctx,
      w = ctx.width - 80,
      machines = builtMachines(ctx),
      cols = rowColumns(ctx.width),
      cw = w / cols,
      cardWidth = cw - PANEL_ROW.gap,
      head = industriesHead(ctx),
      content = ctx.list(head + Math.ceil(machines.length / cols) * PANEL_ROW.pitch, true);
    if (head)
      ui.text(
        content,
        'CatalogSummary',
        t('buildings.summary', { count: machines.length }),
        w / 2,
        -head / 2,
        w - 20,
        44,
        23,
        PANEL_BROWN
      );
    machines.forEach((owned, i) => {
      const machineType = game.machineTypes.find(type => type.id === owned.type)!;
      const count = game.catalog.products.filter(r => r.machine === machineType.id).length;
      const card = art.card(
          content,
          cw * ((i % cols) + 0.5),
          -head - (Math.floor(i / cols) + 0.5) * PANEL_ROW.pitch,
          cardWidth,
          PANEL_ROW.height,
          'BuildingCard'
        ),
        left = -cardWidth / 2,
        buttonX = cardWidth / 2 - PANEL_ROW.gap - INDUSTRIES.button / 2;
      ui.item(card, `assets/sprites/${machineType.image}.png`, left + PANEL_ROW.icon, 0, PANEL_ROW.iconSize);
      rowText(
        ui,
        card,
        'BuildingName',
        game.machineName(owned),
        t('buildings.recipes', { count }),
        left + PANEL_ROW.text,
        0,
        buttonX - INDUSTRIES.button / 2 - 10 - (left + PANEL_ROW.text)
      );
      ui.button(
        card,
        'building-instance-' + owned.id,
        t('buildings.open'),
        buttonX,
        0,
        INDUSTRIES.button,
        TOUCH_TARGET.designMinimum,
        () => {
          state.machineTypeId = machineType.id;
          state.machineId = owned.id;
          state.factoryRecipesExpanded = false;
          app.open('factory');
        }
      );
    });
    ctx.footer('open-building-shop', t('buildings.shop'), () => app.open('shop', { shopTab: 'buildings' }), {
      quiet: true,
    });
  },
};

export const industryPanel: PanelDefinition = {
  back: true,
  title: ctx =>
    ctx.game.machineTypes.find(type => type.id === ctx.state.machineTypeId)?.name ?? t('buildings.fallback'),
  // The first row is the building itself, across the whole window.
  fitHeight: ctx =>
    rowsHeight(
      ctx.height,
      0,
      1 +
        Math.ceil(
          ctx.game.catalog.products.filter(r => r.machine === ctx.state.machineTypeId).length / rowColumns(ctx.width)
        ),
      true
    ),
  render(ctx: PanelContext): void {
    const { app, state, game, farm: s, ui, art } = ctx,
      w = ctx.width - 80,
      enabled = ctx.canAct;
    const machineType = game.machineTypes.find(type => type.id === state.machineTypeId);
    if (!machineType) return;
    const owned =
        s.machines.find(m => m.id === state.machineId && m.type === machineType.id) ??
        s.machines.find(m => m.type === machineType.id),
      recipes = game.catalog.products.filter(r => r.machine === machineType.id);
    const unlock = game.machineConstructionOffer(machineType.id),
      price = unlock.price,
      cols = rowColumns(ctx.width),
      cw = w / cols,
      cardWidth = cw - PANEL_ROW.gap,
      infoWidth = w - PANEL_ROW.gap,
      content = ctx.list((1 + Math.ceil(recipes.length / cols)) * PANEL_ROW.pitch, true);
    // The back button of the workshop dialog, in this dialog's design units.
    const css = 1 / CSS_CHROME_SCALE,
      back = ui.node(
        ctx.card,
        'all-buildings',
        -ctx.width / 2 + BACK_BUTTON.left * css,
        ctx.height / 2 - CSS_TITLE_TOP * css,
        BACK_BUTTON.width * css,
        BACK_BUTTON.height * css
      );
    softFace(ctx, back, 'info', BACK_BUTTON.width, BACK_BUTTON.faceHeight, css);
    ui.text(back, 'Title', t('factory.back'), 0, 0, 90, 50, 22, PANEL_BROWN);
    ui.bindButton(back, 'all-buildings', () => app.open('industries'));
    // The window title already names the building.
    const info = art.card(content, w / 2, -PANEL_ROW.pitch / 2, infoWidth, PANEL_ROW.height, 'BuildingInfo');
    ui.item(info, `assets/sprites/${machineType.image}.png`, -infoWidth / 2 + PANEL_ROW.icon, 0, 84);
    ui.text(
      info,
      'IndustryDescription',
      owned
        ? t('industry.recipes', { count: recipes.length })
        : unlock.unlocked
          ? t('industry.buildOnce', { count: recipes.length })
          : unlock.reason,
      PANEL_ROW.text / 2,
      0,
      infoWidth - PANEL_ROW.text - 24,
      88,
      26,
      ink
    ).horizontalAlign = Label.HorizontalAlign.LEFT;
    ctx.footer(
      'purchase-industry',
      owned
        ? t('industry.openProduction')
        : unlock.unlocked
          ? t('industry.build', { coins: price ?? 0 })
          : t('common.locked'),
      () => {
        if (owned) {
          state.machineId = owned.id;
          state.factoryRecipesExpanded = false;
          app.open('factory');
        } else
          app.act(
            { type: 'buyMachine', machineType: machineType.id, building: unlock.buildingId ?? undefined },
            'Click 1',
            () => {
              const bought = app.game.state.machines.find(m => m.buildingId === unlock.buildingId);
              if (bought) {
                state.machineId = bought.id;
                state.factoryRecipesExpanded = false;
                app.open('factory');
              }
            }
          );
      },
      { side: 'right', enabled: owned ? true : enabled && unlock.unlocked && price !== null && s.coins >= price }
    );
    recipes.forEach((r, i) => {
      const recipeUnlock = game.recipeUnlockStatus(r.id);
      const rowLeft = -cardWidth / 2,
        row = art.card(
          content,
          cw * ((i % cols) + 0.5),
          -(Math.floor(i / cols) + 1.5) * PANEL_ROW.pitch,
          cardWidth,
          PANEL_ROW.height,
          'BuildingRecipe'
        ),
        picture = ui.item(row, `assets/sprites/${r.image}.png`, rowLeft + PANEL_ROW.icon, 0, PANEL_ROW.iconSize);
      if (!recipeUnlock.unlocked) picture.getComponent(Sprite)!.color = INDUSTRY_LOCKED;
      rowText(
        ui,
        row,
        'IndustryRecipe',
        `${r.name} · ${countdown(remainingSeconds(r.duration, 0, ctx.speed))}`,
        recipeUnlock.unlocked
          ? recipeInputs(r)
              .map(v => `${v.quantity} ${game.item(v.key)?.name ?? v.key}`)
              .join(' + ')
          : recipeUnlock.reason,
        rowLeft + PANEL_ROW.text,
        0,
        cardWidth - PANEL_ROW.text - 24
      );
    });
    ctx.footer(
      'focus-industry',
      state.recipeReturnMachineId >= 0 ? productionReturnLabel(ctx) : owned ? t('industry.goTo') : 'Shop',
      () => {
        if (state.recipeReturnMachineId >= 0) returnToProduction(ctx);
        else if (!owned) app.open('shop', { shopTab: 'buildings' });
        else {
          app.close();
          app.focusBuilding(owned.buildingId!);
        }
      },
      { side: 'left', quiet: true }
    );
  },
};

/** Every place each ingredient of a recipe comes from, under the ingredient's own line. */
function sourceRows(ctx: PanelContext, r: Recipe): SourceRow[] {
  const { app, state, game, farm: s } = ctx;
  const rows: SourceRow[] = [];
  const lacking = (ingredient: ItemAmount): boolean => game.quantity(ingredient.key) < ingredient.quantity,
    // The ingredient the player asked about first, then what is missing, then the rest.
    rank = (ingredient: ItemAmount): number =>
      ingredient.key === state.sourceItemKey ? 0 : lacking(ingredient) ? 1 : 2,
    inputs = recipeInputs(r)
      .map((ingredient, index) => ({ ingredient, index }))
      .sort((a, b) => rank(a.ingredient) - rank(b.ingredient) || a.index - b.index);
  for (const { ingredient } of inputs) {
    const item = game.item(ingredient.key);
    if (!item) continue;
    rows.push({
      name:
        t('sources.stock', { name: item.name, have: game.quantity(item.key), need: ingredient.quantity }) +
        (lacking(ingredient) ? t('ingredient.missing') : ''),
      image: stockIcon(ctx.art, item),
      missing: lacking(ingredient),
    });
    for (const f of game.catalog.farm.filter(crop => cropItemKey(crop) === item.key))
      rows.push({
        name:
          t('sources.goToField', { name: f.name }) +
          (game.cropUnlockStatus(f.id).unlocked ? '' : ' · ' + game.cropUnlockStatus(f.id).reason),
        act: () => {
          app.close();
          app.focusHome();
        },
      });
    for (const source of game.catalog.products.filter(recipe => recipeOutputs(recipe).some(o => o.key === item.key))) {
      const machineType = game.machineTypes.find(type => type.id === source.machine);
      if (!machineType) continue;
      const owned = s.machines.filter(m => m.type === machineType.id),
        offer = game.machineConstructionOffer(machineType.id),
        unlock = game.recipeUnlockStatus(source.id);
      if (!owned.length)
        rows.push({
          name: `${machineType.name}\n${offer.unlocked ? t('sources.notBought', { coins: offer.price ?? 0 }) : offer.reason}`,
          act: () => app.open('shop', { shopTab: 'buildings', shopItem: 'shop-machine-' + machineType.id }),
        });
      for (const machine of owned)
        rows.push({
          name: `${game.machineName(machine)}\n${unlock.unlocked ? t('sources.make', { name: source.name }) : unlock.reason}`,
          act: () => {
            state.machineTypeId = machineType.id;
            state.machineId = machine.id;
            state.selectedRecipeId = source.id;
            state.factoryRecipesExpanded = false;
            app.open('factory', { fromSources: true });
          },
        });
    }
    for (const animal of (game.catalog.livestock ?? []).filter(type => type.output === item.key)) {
      const definition = firstPenSite(game.catalog, animal.key);
      const pens = s.plots.filter(plot => plot.residents?.species === animal.key);
      if (!pens.length && definition) {
        const offer = game.penConstructionOffer(animal.key);
        rows.push({
          name: `${animal.name}\n${offer.unlocked ? t('sources.buyPen') : offer.reason}`,
          act: () => app.open('shop', { shopTab: 'animals', shopItem: penShopItem(game.catalog, animal.key) }),
        });
      }
      for (const pen of pens)
        rows.push({
          name: t('sources.feedPen', { name: game.penName(pen.id) }),
          act: () => {
            state.penId = pen.id;
            app.open('livestock');
          },
        });
    }
  }
  return rows;
}

export const ingredientsPanel: PanelDefinition = {
  title: () => t('sources.title'),
  size: SOURCES_SIZE,
  fitHeight: ctx => {
    const r = ctx.game.product(ctx.state.sourceRecipeId);
    return r ? sourcesFit(ctx.height, sourceRows(ctx, r).length).height : Infinity;
  },
  render(ctx: PanelContext): void {
    const { app, state, game, farm: s, ui } = ctx,
      w = ctx.width - 80;
    const r = game.product(state.sourceRecipeId);
    if (!r) return;
    const rows = sourceRows(ctx, r);
    const { size } = sourcesFit(ctx.height, rows.length),
      content = ctx.list(size.head + rows.length * size.row, true);
    ui.text(
      content,
      'RecipeTitle',
      `${state.pinnedRecipeId === r.id ? t('recipe.pinnedPrefix') : ''}${r.name}`,
      w / 2,
      -size.head / 2,
      w - 50,
      Math.min(60, size.head),
      29,
      ink
    );
    rows.forEach((row, i) => {
      const y = -size.head - (i + 0.5) * size.row;
      if (row.act)
        ui.button(content, 'ingredient-source-' + i, row.name, w / 2, y, w - 50, Math.min(98, size.row - 4), row.act);
      else {
        if (row.image) ui.item(content, row.image, 52, y, 67);
        const heading = ui.text(
          content,
          'IngredientHeading',
          row.name,
          w / 2 + 44,
          y,
          w - 112,
          96,
          26,
          row.missing ? PANEL_ERROR : PANEL_GREEN
        );
        heading.horizontalAlign = Label.HorizontalAlign.LEFT;
      }
    });
    ctx.footer(
      'ingredients-back',
      state.recipeReturnMachineId >= 0 ? productionReturnLabel(ctx) : t('factory.backTo', { name: r.name }),
      () => {
        if (state.recipeReturnMachineId >= 0) returnToProduction(ctx);
        else {
          const machine = s.machines.find(machine => machine.type === r.machine);
          if (machine) state.machineId = machine.id;
          state.selectedRecipeId = r.id;
          app.open('factory');
        }
      },
      { quiet: true }
    );
  },
};
