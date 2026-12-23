import { BACK_BUTTON, CSS_TITLE_TOP } from '../shared/DialogShellView.constants';
import { Color, instantiate, Label, Node, UITransform, view } from 'cc';
import { FactoryBodyView } from './FactoryBodyView';
import { FactoryQueueSlotView } from './FactoryQueueSlotView';
import { recipeInputs, recipeOutputs } from '../../core/FarmCatalog';
import type { FarmAction } from '../../core/types/ActionTypes';
import type { Machine } from '../../core/types/ProductionTypes';
import type { PanelContext, PanelDefinition } from '../shared/PanelContext.types';
import { rememberProductionTarget, returnToProduction } from './ProductionNavigation';
import { Ui } from '../../render/Ui';
import { PANEL_BROWN as brown, PANEL_ERROR, PANEL_MUTED as muted } from '../shared/PanelPalette.constants';
import { factoryLayout, queueGrid } from './FactoryLayout';
import { FACTORY_LAYOUT, QUEUE_GRID, QUEUE_ROW_TOP } from './FactoryLayout.constants';
import { RECIPE_HERO, RECIPE_HINT_HEIGHT, RECIPE_LIST } from './FactoryPanel.constants';
import { format } from '../../core/Format';
import { countdown, remainingSeconds } from '../../core/Countdown';
import { t } from '../../core/i18n/I18n';

/** One recipe workspace, with fixed queue/actions and a scrollable ingredient or recipe list. */
export const factoryPanel: PanelDefinition = {
  back: true,
  title(ctx) {
    const selected = ctx.farm.machines.find(m => m.id === ctx.state.machineId);
    return selected ? ctx.game.machineName(selected) : t('machine.fallbackName');
  },
  render(ctx: PanelContext): void {
    const { app, state, game, farm: s, ui, art } = ctx;
    let body = ctx.card.getComponentInChildren(FactoryBodyView);
    if (!body) {
      const node = instantiate(ui.prefabs.factoryBody);
      ctx.card.addChild(node);
      body = node.getComponent(FactoryBodyView)!;
    }
    const v = body,
      card = v.node;
    v.begin(ui);
    card.getComponent(UITransform)!.setContentSize(ctx.width, ctx.height);
    const frame = view.getFrameSize(),
      layout = factoryLayout(app.width, frame.width, frame.height);
    const { unit: u, split, width: frameWidth, height: h, padding } = layout;
    const w = frameWidth - padding * 2,
      left = -w / 2;
    const selected: Machine | undefined = s.machines.find(m => m.id === state.machineId) ?? s.machines[0];
    if (!selected) return;
    state.machineId = selected.id;
    const text = (
      parent: Node,
      name: string,
      value: string,
      x: number,
      y: number,
      width: number,
      height: number,
      size = 13,
      color = brown,
      _align = Label.HorizontalAlign.CENTER
    ) => {
      const label = v.label(parent, name, value, x, y, width, height, size, u, color);
      return label;
    };
    const skin = (parent: Node, key: string, x: number, y: number, width: number, height: number, name = key) =>
      v.skin(v.element(parent, name), x, y, width, height, u);
    const item = (parent: Node, image: string, x: number, y: number, size: number, name = 'Product') =>
      v.image(parent, name, art, `assets/sprites/${image}.png`, x, y, size, u);
    const button = (
      parent: Node,
      id: string,
      title: string,
      x: number,
      y: number,
      width: number,
      height: number,
      action: () => void,
      enabled = true,
      key = 'info',
      answers = false
    ) => {
      const node =
        id.startsWith('collect-') || id.startsWith('boost-machine-')
          ? v.collect
          : id.startsWith('produce-')
            ? v.produce
            : id === 'pin-recipe' || id === 'factory-production-return'
              ? v.pin
              : v.element(parent, id);
      return v.action(node, ui, art, id, title, x, y, width, height, u, action, enabled, key, answers);
    };
    const all = v.place(
      v.element(card, 'all-buildings'),
      -frameWidth / 2 + BACK_BUTTON.left,
      h / 2 - CSS_TITLE_TOP,
      BACK_BUTTON.width,
      BACK_BUTTON.height,
      u
    );
    v.skin(v.element(all, 'ButtonFace'), 0, 0, BACK_BUTTON.width, BACK_BUTTON.faceHeight, u);
    // Sent here by a pen that ran out of feed: the way back is the pen, not the list of workshops.
    const pen = s.plots.find(plot => plot.id === state.feedPenId && plot.residents);
    v.bind(ui, all, 'all-buildings', () => (pen ? app.open('livestock', { penId: pen.id }) : app.open('industries')));
    text(all, 'Title', pen ? t('factory.backToPen') : t('factory.back'), 0, 0, 54, 28, 12);
    const wait = (seconds: number): string =>
      countdown(seconds / ctx.speed) + (ctx.speed === 1 ? '' : ` · ${ctx.speed}×`);
    const product = (id: number) => {
      const r = game.product(id);
      if (!r) throw Error('Công thức không hợp lệ: ' + id);
      return r;
    };
    const recipes = game.catalog.products.filter(r => r.machine === selected.type);
    const r = recipes.find(recipe => recipe.id === state.selectedRecipeId) ?? recipes[0];
    if (!r) return;
    state.selectedRecipeId = r.id;
    const inputs = recipeInputs(r),
      // Nothing runs until the finished batches are taken out.
      stopped = !selected.job && !game.trayHasRoomForQueued(selected),
      enough = game.has(inputs),
      unlock = game.recipeUnlockStatus(r.id);
    // The queue opens the panel. Finished batches come first (tap to collect them all), then the running job,
    // queued jobs and free or locked slots. Each job shows its time behind a clock and its own finish-now price.
    for (const name of [
      'MachineStatus',
      'MachineStatusDetail',
      'ProductionProgress',
      'ProductionProgressFill',
      'QueueCount',
    ])
      v.element(card, name).active = false;
    v.collect.active = false;
    const queueLimit = Math.max(selected.capacity, game.queueCapacityLimit(selected.type)),
      ready = selected.tray.length ? 1 : 0,
      slotCount = ready + queueLimit;
    const slots = v.queueSlotNodes(slotCount);
    const jobs = [...(selected.job ? [selected.job] : []), ...selected.waiting],
      grid = queueGrid(split, w, h, slotCount, [
        ...(ready ? [0] : []),
        ...jobs.flatMap((job, i) => (game.machineBoostPrice(selected.id, job.id) ? [ready + i] : [])),
      ]),
      { slotWidth } = grid;
    const workspaceWidth = split ? w - grid.width - FACTORY_LAYOUT.columnGap : w,
      workspaceX = (w - workspaceWidth) / 2;
    v.resizeQueue(left + grid.width / 2, h / 2 - QUEUE_ROW_TOP - grid.height / 2, grid, u);
    for (let index = 0; index < slotCount; index++) {
      const slotView = slots[index].getComponent(FactoryQueueSlotView)!,
        row = Math.floor(index / grid.columns),
        size = { width: slotWidth, height: grid.rowHeights[row], content: grid.slot },
        slotX =
          QUEUE_GRID.overhang / 2 +
          grid.left +
          QUEUE_GRID.gap / 2 +
          (index % grid.columns) * (slotWidth + QUEUE_GRID.gap) +
          slotWidth / 2,
        slotY = -QUEUE_GRID.overhang - grid.tops[row] - size.height / 2;
      slotView.node.setPosition(slotX * u, slotY * u);
      if (index < ready) {
        const batches = selected.tray.length;
        slotView.render(
          ctx,
          'collect-' + selected.id,
          size,
          u,
          () => app.act({ type: 'collectAll', machine: selected.id }, 'Chon sp'),
          ctx.canAct,
          {
            image: product(selected.tray[0].product).image,
            label: batches > 1 ? t('factory.collectCount', { count: batches }) : t('factory.collect'),
            tone: 'ready',
            collect: grid.boost,
          },
          false,
          false,
          0
        );
        continue;
      }
      const slot = index - ready,
        running = slot === 0 && !!selected.job;
      const job = jobs[slot];
      const locked = slot >= selected.capacity,
        next = slot === selected.capacity;
      const price = game.queueSlotPrice(selected.id, slot),
        access = game.queueSlotUnlockStatus(selected.id, slot);
      const id = locked ? (next ? 'expand-queue' : 'queue-locked-' + slot) : 'queue-slot-' + slot;
      const queued = job && !running ? job : null;
      // Every job has its own finish-now price: time left for the running one, all of it when queued.
      const boostPrice = job ? game.machineBoostPrice(selected.id, job.id) : 0;
      slotView.render(
        ctx,
        id,
        size,
        u,
        () => {
          if (locked) app.act({ type: 'expandQueue', machine: selected.id, slot });
        },
        ctx.canAct && locked && next && access.unlocked && s.coins >= price,
        job
          ? {
              image: product(job.product).image,
              label: running ? countdown(remainingSeconds(job.ready, s.time, ctx.speed)) : t('factory.waiting'),
              tone: running ? 'running' : 'queued',
              ...(boostPrice && {
                boost: {
                  id: 'boost-job-' + job.id,
                  price: boostPrice,
                  look: grid.boost,
                  action: () => {
                    const boost: FarmAction = { type: 'boostMachine', machine: selected.id, job: job.id };
                    if (running || game.trayHasRoomForQueued(selected)) app.spendGems(boost, boostPrice, 'Chon sp');
                    else app.act(boost, 'Chon sp');
                  },
                  enabled: ctx.canAct && s.diamonds >= boostPrice && (running || game.trayHasRoomForQueued(selected)),
                },
              }),
              ...(queued && {
                cancel: {
                  id: 'cancel-job-' + queued.id,
                  action: () => app.act({ type: 'cancelQueued', machine: selected.id, job: queued.id }),
                  enabled: ctx.canAct,
                },
              }),
            }
          : null,
        locked,
        next,
        price,
        access.unlocked ? undefined : access.requiredLevel,
        locked
      );
      if (running && job) {
        const current = job;
        ctx.timer(() => {
          if (slotView.stateLabel.isValid)
            slotView.stateLabel.string = countdown(remainingSeconds(current.ready, s.time, ctx.speed));
        });
      }
    }
    const hasReturn =
      state.recipeReturnMachineId >= 0 &&
      (state.recipeReturnMachineId !== selected.id || state.recipeReturnRecipeId !== r.id);
    const queueBottom = split ? 62 : QUEUE_ROW_TOP + grid.height + QUEUE_GRID.sectionGap,
      footerY = -h / 2 + layout.footerBottom + 22,
      room = h - queueBottom - layout.footerBottom - 44 - 10;
    const cols = workspaceWidth >= 400 ? 3 : 2,
      cellWidth = workspaceWidth / cols,
      // Beside the queue there is height for two rows once the list drops its title.
      pickerHead = split ? 0 : RECIPE_LIST.head,
      recipeRow = split
        ? Math.max(RECIPE_LIST.tightRow, Math.min(RECIPE_LIST.row, Math.floor(room / 2)))
        : RECIPE_LIST.row;
    const narrow = workspaceWidth < RECIPE_HERO.narrowBelow,
      heroHeight = narrow ? RECIPE_HERO.narrowHeight : split ? RECIPE_HERO.splitHeight : RECIPE_HERO.height,
      // The picture and the name share the first line; in a narrow column the time and the pin stand under them.
      heroY = narrow ? -30 : -heroHeight / 2,
      secondY = narrow ? -RECIPE_HERO.narrowSecondLine : heroY,
      ingredientTop = heroHeight + 22;
    const ingredientCols = inputs.length === 1 || narrow ? 1 : 2,
      ingredientWidth = workspaceWidth / ingredientCols;
    const recipeHeight = ingredientTop + Math.ceil(inputs.length / ingredientCols) * 60 - 8,
      // The tip alone is not worth scrolling for; why a recipe is locked always shows.
      hint = !unlock.unlocked || recipeHeight > room || recipeHeight + RECIPE_HINT_HEIGHT <= room;
    const contentHeight = state.factoryRecipesExpanded
      ? pickerHead + Math.ceil(recipes.length / cols) * recipeRow
      : recipeHeight + (hint ? RECIPE_HINT_HEIGHT : 0);
    // Why the slots after the next one cannot be bought yet, where the window has room for it.
    const free = split || state.factoryRecipesExpanded ? 0 : Math.max(0, room - contentHeight),
      noteHeight = QUEUE_GRID.noteHeight * (split ? 2 : 1),
      noted =
        queueLimit > selected.capacity + 1 &&
        game.queueSlotUnlockStatus(selected.id, selected.capacity).unlocked &&
        noteHeight <=
          (split ? h - QUEUE_ROW_TOP - grid.height - QUEUE_GRID.sectionGap - layout.footerBottom - 44 : free),
      noteLabel = v.element(card, 'QueueCount');
    noteLabel.active = noted;
    if (noted) {
      const queueEnd = QUEUE_ROW_TOP + grid.height + QUEUE_GRID.sectionGap / 2;
      text(
        card,
        'QueueCount',
        t('factory.slotsInOrder'),
        split ? left + grid.width / 2 : 0,
        h / 2 - queueEnd - noteHeight / 2,
        split ? grid.width - QUEUE_GRID.gap : w,
        noteHeight,
        11,
        muted
      ).horizontalAlign = Label.HorizontalAlign.CENTER;
    }
    // A short queue leaves room: half of it goes over the recipe rather than all of it under.
    const taken = noted && !split ? noteHeight : 0,
      spare = taken + Math.min(QUEUE_GRID.spareGap, (free - taken) / 2),
      bodyTop = queueBottom + spare,
      // The list of recipes ends on the edge of a row.
      scrollHeight = state.factoryRecipesExpanded
        ? Math.min(room, pickerHead + Math.max(1, Math.floor((room - pickerHead) / recipeRow)) * recipeRow)
        : room - spare;
    v.resizeScroll(workspaceX, h / 2 - bodyTop - scrollHeight / 2, workspaceWidth, scrollHeight, contentHeight, u);
    const viewport = { scroll: v.scroll };
    ctx.adoptScroll(v.scroll);
    v.recipe.active = !state.factoryRecipesExpanded;
    v.picker.active = state.factoryRecipesExpanded;
    const cards = v.syncCards(
      state.factoryRecipesExpanded ? recipes.length : 0,
      state.factoryRecipesExpanded ? 0 : inputs.length
    );
    const content = state.factoryRecipesExpanded ? v.picker : v.recipe;
    if (state.factoryRecipesExpanded) {
      text(
        content,
        'RecipePickerTitle',
        split ? '' : t('factory.pickRecipe'),
        workspaceWidth / 2,
        -13,
        workspaceWidth,
        25,
        15,
        brown,
        Label.HorizontalAlign.LEFT
      );
      recipes.forEach((recipe, i) => {
        const available = game.recipeUnlockStatus(recipe.id),
          level = recipe.requiredLevel ?? 1,
          lockedNote = available.unlocked
            ? ''
            : game.progress.level < level
              ? ` · Lv ${level}`
              : t('recipe.lockedSuffix'),
          x = cellWidth * ((i % cols) + 0.5),
          y = -pickerHead - recipeRow / 2 - Math.floor(i / cols) * recipeRow;
        cards.choices[i].render(
          ctx,
          recipe,
          recipe.id === r.id,
          lockedNote,
          x,
          y,
          cellWidth - 8,
          Math.min(98, recipeRow - 4),
          u,
          () => {
            state.selectedRecipeId = recipe.id;
            state.factoryRecipesExpanded = false;
            viewport.scroll.scrollToTop(0);
            ctx.render();
          }
        );
      });
    } else {
      item(content, r.image, 28, heroY, 54, 'RecipeHero');
      const quantity = recipeOutputs(r).reduce((n, output) => n + output.quantity, 0);
      skin(content, 'shopQuantity', 44, heroY - 20, 28, 16, 'RecipeQuantityBackground');
      text(content, 'RecipeQuantity', `×${quantity}`, 44, heroY - 20, 24, 15, 11, Color.WHITE);
      Ui.countOutline(v.element(content, 'RecipeQuantity').getComponent(Label)!);
      const titleWidth = workspaceWidth - (narrow ? 65 : 134),
        titleX = 65 + titleWidth / 2,
        metaWidth = narrow ? workspaceWidth - 64 : titleWidth;
      text(
        content,
        'RecipeTitle',
        r.name,
        titleX,
        narrow ? heroY : heroY + 10,
        titleWidth,
        narrow ? 44 : 30,
        17,
        brown,
        Label.HorizontalAlign.LEFT
      );
      text(
        content,
        'RecipeMeta',
        stopped ? t('factory.trayFull') : `${wait(r.duration)} · +${r.xp ?? 10} XP`,
        narrow ? metaWidth / 2 : titleX,
        narrow ? secondY : heroY - 14,
        metaWidth,
        20,
        11,
        stopped ? PANEL_ERROR : muted,
        Label.HorizontalAlign.LEFT
      );
      const pinned = state.pinnedRecipeId === r.id && state.pinnedMachineId === selected.id;
      button(
        content,
        hasReturn ? 'factory-production-return' : 'pin-recipe',
        hasReturn ? t('factory.return') : pinned ? t('factory.unpin') : t('factory.pin'),
        workspaceWidth - 28,
        secondY,
        56,
        44,
        () => {
          if (hasReturn) {
            returnToProduction(ctx);
            return;
          }
          state.pinnedRecipeId = pinned ? 0 : r.id;
          state.pinnedMachineId = pinned ? -1 : selected.id;
          ctx.render();
        }
      );
      text(
        content,
        'IngredientsTitle',
        t('stock.raw'),
        workspaceWidth / 2,
        -heroHeight - 10,
        workspaceWidth,
        18,
        12,
        muted,
        Label.HorizontalAlign.LEFT
      );
      inputs.forEach((ingredient, i) => {
        const width = ingredientWidth - (ingredientCols > 1 ? 6 : 0);
        cards.ingredients[i].render(
          ctx,
          'recipe-ingredient-' + i,
          ingredient,
          ingredientWidth * ((i % ingredientCols) + 0.5),
          -ingredientTop - 26 - Math.floor(i / ingredientCols) * 60,
          width,
          u,
          () => {
            rememberProductionTarget(ctx, selected.id, r.id);
            state.sourceRecipeId = r.id;
            state.sourceItemKey = ingredient.key;
            app.open('ingredients');
          }
        );
      });
      text(
        content,
        'RecipeHint',
        !hint ? '' : unlock.unlocked ? t('factory.sourcesHint') : unlock.reason,
        workspaceWidth / 2,
        -contentHeight + 9,
        workspaceWidth - 4,
        18,
        11,
        muted
      );
    }
    const chooseWidth = Math.min(150, w * 0.37),
      produceWidth = w - chooseWidth - 10;
    button(
      card,
      'choose-recipe',
      state.factoryRecipesExpanded ? t('factory.backToRecipe') : t('factory.recipes'),
      left + chooseWidth / 2,
      footerY,
      chooseWidth,
      44,
      () => {
        state.factoryRecipesExpanded = !state.factoryRecipesExpanded;
        viewport.scroll.scrollToTop(0);
        ctx.render();
      }
    );
    const produce = button(
      card,
      'produce-' + r.id,
      !unlock.unlocked
        ? t('factory.recipeLocked')
        : !enough
          ? t('factory.findInputs')
          : !game.canQueue(selected)
            ? t('factory.queueFull')
            : t('factory.produce'),
      left + chooseWidth + 10 + produceWidth / 2,
      footerY,
      produceWidth,
      44,
      () => {
        if (!enough && unlock.unlocked) {
          rememberProductionTarget(ctx, selected.id, r.id);
          state.sourceRecipeId = r.id;
          state.sourceItemKey = '';
          app.open('ingredients');
        } else app.act({ type: 'produce', recipe: r.id, machine: selected.id }, 'Lo vi Song');
      },
      unlock.unlocked && (!enough || (ctx.canAct && game.canQueue(selected))),
      'green',
      true
    );
    // The batch that used up the last ingredients turns this button into "find ingredients": another control.
    if (!enough && unlock.unlocked) ui.guardAs(produce, 'find-inputs-' + r.id);
  },
};
