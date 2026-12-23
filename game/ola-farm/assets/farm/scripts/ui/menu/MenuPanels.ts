import {
  COINS_HEAD,
  GUIDE,
  MENU_ROW_COLOR,
  QUESTION_SIZE,
  MENU_INPUT_COLOR,
  GROUP_NAMES,
  MENU_FOOT,
  MENU_ROW,
  WIDE_MENU,
  WIDE_MENU_HEIGHT,
} from './MenuPanels.constants';
import { EditBox, Label, Node, UITransform } from 'cc';
import { countdown, remainingSeconds } from '../../core/Countdown';
import { orderedCrops } from '../../core/FarmGame';
import { penDefinition } from '../../core/FarmCatalog';
import { format } from '../../core/Format';
import { ink } from '../../render/constants/Ui.constants';
import type { QuestionAnswer } from './MenuPanels.types';
import type { PanelContext, PanelDefinition } from '../shared/PanelContext.types';
import { PANEL_BROWN, PANEL_ERROR } from '../shared/PanelPalette.constants';
import { FOOTER_BOTTOM, FOOTER_ROOM, LIST_CHROME } from '../shared/PanelHost.constants';
import { rowColumns, rowsHeight, rowText } from '../shared/PanelRows';
import { PANEL_ROW } from '../shared/PanelRows.constants';
import { TOUCH_TARGET } from '../shared/ProductionTouch.constants';
import { t } from '../../core/i18n/I18n';

/** Height of every button in these windows, in design units. */
const BUTTON = TOUCH_TARGET.designMinimum;

function offlineGuide(ctx: PanelContext): string {
  const offline = ctx.app.session.runtime.session;
  return !offline.offlineProgressEnabled
    ? t('offline.disabled')
    : offline.maxOfflineSeconds === null
      ? t('offline.unlimited')
      : t('offline.capped', { time: countdown(offline.maxOfflineSeconds) });
}

/** Text to read, starting at the left edge and as tall as it needs; returns where it ends. */
function reading(
  { ui, art }: PanelContext,
  content: Node,
  name: string,
  value: string,
  top: number,
  x: number,
  w: number,
  heading = false
): number {
  const size = heading ? GUIDE.heading : GUIDE.text,
    label = ui.text(content, name, value, x, 0, w, size, size, heading ? ink : PANEL_BROWN);
  if (heading && art.shopFont) label.font = art.shopFont;
  label.horizontalAlign = Label.HorizontalAlign.LEFT;
  label.verticalAlign = Label.VerticalAlign.TOP;
  label.enableWrapText = true;
  label.overflow = Label.Overflow.RESIZE_HEIGHT;
  label.updateRenderData(true);
  const height = label.node.getComponent(UITransform)!.height;
  label.node.setPosition(x, top - height / 2);
  return top - height;
}

/** Paragraphs of a guide; one that starts with a line in capitals has that line as its heading. */
function guideText(ctx: PanelContext, content: Node, value: string, top: number, x: number, w: number): number {
  let bottom = top;
  value.split('\n\n').forEach((part, i) => {
    if (i) bottom -= GUIDE.gap;
    const [first, ...rest] = part.split('\n'),
      titled = rest.length > 0 && first === first.toUpperCase();
    if (titled) bottom = reading(ctx, content, 'HelpHeading', first, bottom, x, w, true) - GUIDE.headingGap;
    bottom = reading(ctx, content, 'Help', titled ? rest.join('\n') : part, bottom, x, w);
  });
  return bottom;
}

/** Make a list as long as what was put in it. */
function endAt(content: Node, bottom: number): void {
  const area = content.getComponent(UITransform)!;
  area.height = Math.max(area.height, GUIDE.end - bottom);
}

export const welcomePanel: PanelDefinition = {
  title: () => t('welcome.title'),
  fitHeight(ctx) {
    if (ctx.app.session.saver.legacySource()) return Infinity;
    // Measured once with the text it will show, then thrown away.
    const sample = ctx.ui.node(ctx.card, 'Sample', 0, 0, 1, 1),
      body = t('welcome.body', { offline: offlineGuide(ctx) }),
      bottom = reading(ctx, sample, 'WelcomeGuide', body, -6, 0, ctx.width - 130);
    sample.removeFromParent();
    sample.destroy();
    return LIST_CHROME + FOOTER_ROOM + GUIDE.end - bottom;
  },
  render(ctx: PanelContext): void {
    const { app, ui, width: w } = ctx,
      content = ctx.list(0, true),
      cx = w / 2 - 40;
    let bottom = reading(
      ctx,
      content,
      'WelcomeGuide',
      t('welcome.body', { offline: offlineGuide(ctx) }),
      -6,
      cx,
      w - 130
    );
    if (app.session.saver.legacySource()) {
      bottom = reading(ctx, content, 'LegacySaveNotice', t('welcome.legacy'), bottom - 28, cx, w - 130);
      ui.button(
        content,
        'export-legacy',
        t('save.exportLegacy'),
        cx,
        bottom - 64,
        w - 140,
        BUTTON,
        () => app.exportSave('legacy'),
        { variant: 'blue' }
      );
      bottom -= 108;
    }
    endAt(content, bottom);
    ctx.footer('welcome-start', t('welcome.start'), () =>
      app.act({ type: 'dismissGuide' }, 'Click 1', () => app.close())
    );
  },
};

/** Fields in the order they are numbered and bought, then the pens. */
function listedPlots({ game, farm }: PanelContext) {
  const nextField = game.nextLockedCrop(),
    listed = farm.plots.filter(
      p => game.isActivePlot(p) && (!game.simple || p.group !== 'crop' || p.unlocked || p.id === nextField?.id)
    );
  return orderedCrops(listed).concat(listed.filter(p => p.group !== 'crop'));
}

export const plotsPanel: PanelDefinition = {
  title: () => t('plots.title'),
  fitHeight: ctx => rowsHeight(ctx.height, 0, Math.ceil(listedPlots(ctx).length / rowColumns(ctx.width)), false),
  render(ctx: PanelContext): void {
    const { app, game, farm: s, ui, width: w } = ctx;
    const plots = listedPlots(ctx),
      cols = rowColumns(w),
      cw = (w - 80) / cols,
      cardWidth = cw - PANEL_ROW.gap,
      content = ctx.list(Math.ceil(plots.length / cols) * PANEL_ROW.pitch);
    const canSelect = !app.session.storageFailed && (!app.session.paused || app.session.pauseBeforeMenu === false);
    plots.forEach((p, i) => {
      const x = cw * ((i % cols) + 0.5),
        y = -(Math.floor(i / cols) + 0.5) * PANEL_ROW.pitch;
      ui.box(content, 'PlotRow', x, y, cardWidth, PANEL_ROW.height, MENU_ROW_COLOR);
      // Against the row's right edge, with the same margin as above and below.
      const buttonX = x + cardWidth / 2 - PANEL_ROW.edge - 75,
        textLeft = x - cardWidth / 2 + 24;
      // A pen goes by the name it has on the map and in the Shop; one that is not built leads to its Shop card.
      const pen = penDefinition(game.catalog, p),
        unbuilt = !!pen && !p.residents,
        number =
          p.group === 'crop' ? orderedCrops(s.plots).findIndex(plot => plot.id === p.id) + 1 : (p.cell ?? p.id) + 1,
        title = pen ? game.penName(p.id) : `${t(GROUP_NAMES[p.group])} #${number}`;
      const text = rowText(ui, content, 'PlotText', title, '', textLeft, y, buttonX - 75 - 12 - textLeft);
      ctx.timer(() => {
        if (!text.title.isValid) return;
        const field = game.simple && p.group === 'crop' && !p.unlocked ? game.fieldUnlockOffer(p.id) : null;
        const access = unbuilt ? game.penUnlockStatus(p.id) : null;
        const status = access
          ? access.unlocked
            ? t('plots.notBuilt')
            : game.progress.level < (pen?.requiredLevel ?? 1)
              ? t('common.needLevel', { level: pen?.requiredLevel ?? 1 })
              : access.reason
          : field
            ? field.unlocked
              ? t('plots.buyLand', { coins: field.price ?? 0 })
              : field.reason
            : !p.unlocked
              ? t('plots.notImproved')
              : p.crop
                ? `${game.farm(p.crop)?.name ?? ''} · ${game.isReady(p) ? t('plots.ripe') : countdown(remainingSeconds(p.ready, s.time, app.session.speed))}`
                : p.residents
                  ? (game.catalog.livestock?.find(t => t.key === p.residents?.species)?.name ?? t('plots.pen'))
                  : t('plots.empty');
        text.note.string = status;
      });
      ui.button(
        content,
        `plot-${p.id}`,
        unbuilt
          ? t('plots.viewShop')
          : !p.unlocked
            ? game.simple && p.group === 'crop'
              ? t('plots.viewField')
              : t('plots.improve')
            : game.isReady(p)
              ? t('plots.harvest')
              : t('plots.select'),
        buttonX,
        y,
        150,
        BUTTON,
        () => {
          app.close();
          // The field may be off screen: its strip or bubble would open over a map that does not show it.
          if (p.group === 'crop') app.focusHome();
          app.tapPlot(p.id);
        },
        { enabled: canSelect }
      );
    });
  },
};

export const pausePanel: PanelDefinition = {
  title: 'Menu',
  fitHeight(ctx) {
    if (ctx.width >= WIDE_MENU) return WIDE_MENU_HEIGHT;
    // Two across: the whole menu, or as many whole rows as a low window shows.
    const whole = LIST_CHROME + MENU_ROW * 4 + MENU_FOOT;
    return ctx.height >= whole
      ? whole
      : LIST_CHROME + Math.max(1, Math.floor((ctx.height - LIST_CHROME) / MENU_ROW)) * MENU_ROW;
  },
  render(ctx: PanelContext): void {
    const { app, ui, art, width: w } = ctx,
      settings = app.session.settings;
    // Four across on a wide window, so all eight show without scrolling.
    const cols = w < WIDE_MENU ? 2 : 4,
      content = ctx.list((8 / cols) * MENU_ROW + MENU_FOOT),
      cw = (w - 100) / cols;
    const buttons: Array<[string, string, string, () => void]> = [
      ['arrange', t('menu.arrange'), 'pauseMenu', () => app.beginArrangement()],
      [
        'home',
        t('menu.farm'),
        'pausePlay',
        () => {
          app.close();
          app.focusHome();
        },
      ],
      ['plots', t('plots.title'), 'pauseMenu', () => app.open('plots')],
      ['restart', t('menu.restart'), 'pauseRestart', () => app.open('restart-confirm')],
      ['resume', t('menu.resume'), 'pausePlay', () => app.close()],
      [
        'sound',
        t('menu.sound', { state: t(settings.sound ? 'common.on' : 'common.off') }),
        'pauseSound',
        () => app.toggleAudio('sound'),
      ],
      [
        'music',
        t('menu.music', { state: t(settings.music ? 'common.on' : 'common.off') }),
        'pauseMusic',
        () => app.toggleAudio('music'),
      ],
      ['help', t(app.session.online ? 'help.onlineTitle' : 'help.title'), 'pauseHelp', () => app.open('help')],
    ];
    buttons.forEach(([id, title, image, action], i) =>
      ui.button(
        content,
        id,
        title,
        10 + cw * ((i % cols) + 0.5),
        -80 - Math.floor(i / cols) * MENU_ROW,
        Math.min(cw - 24, 270),
        144,
        action,
        { icon: art.data.panels.widgets[image].texture }
      )
    );
    const y = -Math.ceil(buttons.length / cols) * MENU_ROW - 40;
    if (app.session.realTime) ui.text(content, 'RealTime', t('menu.realTime'), (w - 80) / 2, y, w - 100, 60, 22, ink);
    else
      app.session.availableSpeeds.forEach((speed, i) =>
        ui.button(
          content,
          'speed-' + speed,
          `${speed}×${ctx.speed === speed ? ' ✓' : ''}`,
          (w - 80) / 2 + (i - 1) * 150,
          y,
          130,
          55,
          () => app.setSpeed(speed),
          { variant: 'blue' }
        )
      );
  },
};

/** Text centred over one or two equal buttons, sized by QUESTION_SIZE; the main answer is green and on the right. */
function question({ ui, card, width: w, height: h }: PanelContext, body: string, answers: QuestionAnswer[]): void {
  const buttonY = -h / 2 + FOOTER_BOTTOM + BUTTON / 2,
    gap = 24,
    buttonWidth = answers.length > 1 ? (w - 120 - gap) / 2 : Math.min(360, w - 120);
  const top = h / 2 - 105,
    bottom = buttonY + BUTTON / 2 + 25;
  ui.text(card, 'Question', body, 0, (top + bottom) / 2, w - 130, top - bottom, 28, ink);
  answers.forEach((answer, i) => {
    const button = ui.button(
      card,
      answer.id,
      answer.title,
      (i - (answers.length - 1) / 2) * (buttonWidth + gap),
      buttonY,
      buttonWidth,
      BUTTON,
      answer.action,
      {
        enabled: answer.enabled,
        variant: answer.quiet || answer.danger ? 'blue' : 'green',
        fontSize: answers.length > 1 ? 27 : 31,
      }
    );
    if (answer.danger) button.getChildByName('Title')!.getComponent(Label)!.color = PANEL_ERROR;
  });
}

function confirmPanel(kind: 'improve' | 'restart-confirm'): PanelDefinition {
  return {
    title: ctx =>
      kind === 'improve'
        ? ctx.game.simple
          ? t('land.title', {
              number: orderedCrops(ctx.farm.plots).findIndex(plot => plot.id === ctx.state.improveId) + 1,
            })
          : t('confirm.improveTitle')
        : t('menu.restart'),
    size: QUESTION_SIZE,
    render(ctx: PanelContext): void {
      const { app, state } = ctx;
      const improve = kind === 'improve';
      question(
        ctx,
        improve ? t('confirm.improve') : t(app.session.online ? 'confirm.restartOnline' : 'confirm.restart'),
        [
          {
            id: 'cancel-confirm',
            title: improve ? t('common.cancel') : t('confirm.restartKeep'),
            action: () => (improve ? app.close() : app.open('pause')),
            quiet: improve,
          },
          {
            id: 'confirm',
            title: improve ? t('common.ok') : t('confirm.restartYes'),
            danger: !improve,
            action: () => {
              if (!improve) app.restart();
              else if (state.improveId !== null)
                app.act({ type: 'improve', plot: state.improveId }, 'Click 1', () => app.close());
            },
            enabled: !improve || ctx.canAct,
          },
        ]
      );
    },
  };
}
export const improvePanel = confirmPanel('improve');
export const restartConfirmPanel = confirmPanel('restart-confirm');

function guide(ctx: PanelContext): string {
  const start = ctx.game.catalog.economy?.startingWallet;
  return t('help.body', { coins: start?.coins ?? 500, gems: start?.diamonds ?? 10, offline: offlineGuide(ctx) });
}

/** The server keeps the farm, so there is nothing here to export, import or recover. */
function onlineHelp(ctx: PanelContext): void {
  const { app, game, ui, width: w } = ctx,
    cx = (w - 80) / 2,
    content = ctx.list(0);
  const bottom = guideText(
    ctx,
    content,
    [guide(ctx), t('help.newFarm'), t('help.online')].join('\n\n'),
    -6,
    cx,
    w - 135
  );
  ui.button(
    content,
    'rescue',
    t('help.rescue'),
    cx,
    bottom - 72,
    w - 160,
    BUTTON,
    () => {
      app.close();
      app.act({ type: 'rescue' });
    },
    { enabled: game.canRescue() }
  );
  endAt(content, bottom - 124);
}

/** The same farm was opened in another window; closing this panel in any way plays here again. */
export const elsewherePanel: PanelDefinition = {
  title: () => t('elsewhere.title'),
  size: QUESTION_SIZE,
  render(ctx: PanelContext): void {
    question(ctx, t('elsewhere.body'), [
      { id: 'play-here', title: t('elsewhere.here'), action: () => ctx.app.close() },
    ]);
  },
};

/** The online farm cannot be played right now. Closing it in any way tries again. */
export const connectionPanel: PanelDefinition = {
  title: ({ app }) => t(`online.${app.session.online?.issue ?? 'lost'}`),
  size: QUESTION_SIZE,
  render(ctx: PanelContext): void {
    const online = ctx.app.session.online,
      issue = online?.issue ?? 'lost',
      reload = issue === 'outdated' || issue === 'signedOut',
      checking = !!online?.checking;
    question(ctx, t(`online.${issue}Body`), [
      {
        id: 'reconnect',
        title: checking ? t('online.checking') : t(reload ? 'online.reload' : 'online.retry'),
        action: () => ctx.app.reconnect(),
        enabled: !checking,
      },
    ]);
  },
};

export const helpPanel: PanelDefinition = {
  title: ({ app }) => t(app.session.online ? 'help.onlineTitle' : 'help.title'),
  render(ctx: PanelContext): void {
    const { app, game, ui, width: w } = ctx,
      cx = (w - 80) / 2;
    if (app.session.online) return onlineHelp(ctx);
    // A stopped save sends the player here, so its way out comes before the guide.
    const urgent = !!app.session.pendingPack,
      content = ctx.list(0);
    let bottom = urgent ? -210 : -6;
    const recoveryButton = (id: string, title: string, y: number, action: () => void): void => {
      ui.button(content, id, title, cx, y, w - 160, BUTTON, action, {
        variant: id.startsWith('export') ? 'blue' : 'green',
      });
    };
    const urgentActions: Array<[string, string, () => void]> = [
      ['retry-save', t('save.retry'), () => app.retrySave()],
      ['export-pending', t('save.exportPending'), () => app.exportSave('pending')],
    ];
    if (urgent) urgentActions.forEach(([id, title, action], i) => recoveryButton(id, title, -50 - i * 100, action));
    bottom = guideText(
      ctx,
      content,
      [guide(ctx), t('help.newFarm'), t('help.local')].join('\n\n'),
      bottom,
      cx,
      w - 135
    );
    ui.button(content, 'export', t('save.exportJson'), cx, bottom - 72, w - 160, BUTTON, () => app.exportSave(), {
      variant: 'blue',
    });
    ui.button(content, 'import', t('save.importJson'), cx, bottom - 172, w - 160, BUTTON, () => app.importSave(), {
      variant: 'blue',
    });
    ui.button(
      content,
      'save-text',
      t('save.textJson'),
      cx,
      bottom - 272,
      w - 160,
      BUTTON,
      () => {
        ctx.state.saveText = '';
        app.open('save-text');
      },
      { variant: 'blue' }
    );
    ui.button(
      content,
      'rescue',
      t('help.rescue'),
      cx,
      bottom - 372,
      w - 160,
      BUTTON,
      () => {
        app.close();
        app.act({ type: 'rescue' });
      },
      { enabled: game.canRescue() && !app.session.storageFailed }
    );
    // What to export when something went wrong, under a caption per case so the copies are not mistaken for each other.
    const groups: Array<[string, Array<[string, string, () => void]>]> = [
      [
        t('save.groupRecovery'),
        [
          ...(urgent ? [] : urgentActions),
          ['export-source', t('save.exportSource'), () => app.exportSave('source')],
          ['export-backup', t('save.exportBackup'), () => app.exportSave('backup')],
        ],
      ],
      [
        t('save.groupLegacy'),
        [
          ['export-legacy', t('save.exportLegacy'), () => app.exportSave('legacy')],
          ['export-legacy-backup', t('save.exportLegacyBackup'), () => app.exportSave('legacy-backup')],
        ],
      ],
    ];
    let y = bottom - 372;
    for (const [caption, actions] of groups) {
      y -= 84;
      ui.text(content, 'SaveGroup', caption, cx, y, w - 160, 36, 24, ink);
      y += 26;
      for (const [id, title, action] of actions) recoveryButton(id, title, (y -= 100), action);
    }
    endAt(content, y - 48);
  },
};

/** The coin dialog with every pack and its close button in sight. */
const coinsHeight = (packs: number): number => rowsHeight(Infinity, COINS_HEAD, packs, true);

/** Opened by the "+" on the coin wallet: trade diamonds for coin packs, the only coin top-up the farm has. */
export const coinsPanel: PanelDefinition = {
  title: () => t('coins.title'),
  // A low screen gives the room of "Đóng" to the packs; the round button still closes.
  fitHeight(ctx) {
    const count = ctx.game.coinPacks.length,
      whole = coinsHeight(count);
    return ctx.height >= whole ? whole : rowsHeight(ctx.height, COINS_HEAD, count, false);
  },
  render(ctx: PanelContext): void {
    const { app, farm: s, ui, art, width: w } = ctx,
      packs = ctx.game.coinPacks,
      closing = ctx.height >= coinsHeight(packs.length) - 1,
      content = ctx.list(packs.length * PANEL_ROW.pitch + COINS_HEAD, closing);
    ui.text(
      content,
      'CoinsHelp',
      t('coins.help', { count: s.diamonds }),
      (w - 80) / 2,
      -COINS_HEAD / 2,
      w - 140,
      60,
      23,
      PANEL_BROWN
    );
    packs.forEach((pack, i) => {
      const y = -COINS_HEAD - (i + 0.5) * PANEL_ROW.pitch,
        affordable = s.diamonds >= pack.diamonds,
        buttonWidth = 160,
        left = PANEL_ROW.gap / 2,
        right = w - 80 - left,
        textLeft = left + 90,
        textWidth = right - PANEL_ROW.edge - buttonWidth - 12 - textLeft;
      ui.box(content, 'PackRow', (w - 80) / 2, y, right - left, PANEL_ROW.height, MENU_ROW_COLOR);
      art.image(content, art.data.ui.widgets.dollar.texture, left + 50, y, 56, 56, 'PackCoin');
      const amount = ui.text(
        content,
        'PackText',
        t('common.coins', { coins: pack.coins }),
        textLeft + textWidth / 2,
        y,
        textWidth,
        40,
        28,
        ink
      );
      amount.horizontalAlign = Label.HorizontalAlign.LEFT;
      amount.enableWrapText = false;
      const button = ui.button(
          content,
          `coin-pack-${i}`,
          affordable ? format(pack.diamonds) : t('coins.missing', { count: pack.diamonds - s.diamonds }),
          right - PANEL_ROW.edge - buttonWidth / 2,
          y,
          buttonWidth,
          BUTTON,
          () => app.act({ type: 'buyCoins', pack: i }, 'Click 1', () => ctx.render()),
          { enabled: affordable, answers: true, fontSize: 26 }
        ),
        gem = art.plot(button, 'gemOutline', 0, 0, 38, 38, 'PackGem');
      ui.centerPair(button.getChildByName('Title')!.getComponent(Label)!, gem, 0, 4, 8, false, buttonWidth - 28);
    });
    if (closing) ctx.footer('coins-close', t('common.close'), () => app.close(), { quiet: true });
  },
};
export const saveTextPanel: PanelDefinition = {
  title: () => t('save.jsonTitle'),
  render(ctx: PanelContext): void {
    const { app, state, ui, card, width: w, height: h } = ctx;
    const node = ui.box(card, 'JsonInput', 0, 32, w - 110, h - 290, MENU_INPUT_COLOR);
    const edit = ui.textField(
      node,
      ui.text(node, 'InputLabel', '', 0, 0, w - 150, h - 330, 18, ink),
      ui.text(node, 'Placeholder', t('save.pastePlaceholder'), 0, 0, w - 150, h - 330, 22, ink)
    );
    edit.inputMode = EditBox.InputMode.ANY;
    edit.maxLength = 2_000_000;
    edit.string = state.saveText;
    node.active = true;
    edit.node.on(EditBox.EventType.TEXT_CHANGED, () => {
      state.saveText = edit.string;
    });
    ctx.footer('apply-import', t('save.importText'), () => app.importText(edit.string), { side: 'left' });
    ctx.footer(
      'show-json',
      t('save.showCurrent'),
      () => {
        edit.string = app.session.exportText();
        state.saveText = edit.string;
      },
      { side: 'right', quiet: true }
    );
  },
};
