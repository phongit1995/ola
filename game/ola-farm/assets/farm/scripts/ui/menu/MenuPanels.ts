import {
  GUIDE_TEXT_SIZE,
  MENU_ROW_COLOR,
  QUESTION_SIZE,
  MENU_INPUT_COLOR,
  GROUP_NAMES,
  WIDE_MENU,
  WIDE_MENU_HEIGHT,
  WIDE_WELCOME_HEIGHT,
} from './MenuPanels.constants';
import { EditBox, Label, Node, UITransform } from 'cc';
import { countdown, remainingSeconds } from '../../core/Countdown';
import { orderedCrops } from '../../core/FarmGame';
import { format } from '../../core/Format';
import { ink } from '../../render/constants/Ui.constants';
import type { QuestionAnswer } from './MenuPanels.types';
import type { PanelContext, PanelDefinition } from '../shared/PanelContext.types';
import { PANEL_ERROR } from '../shared/PanelPalette.constants';
import { t } from '../../core/i18n/I18n';

function offlineGuide(ctx: PanelContext): string {
  const offline = ctx.app.session.runtime.session;
  return !offline.offlineProgressEnabled
    ? t('offline.disabled')
    : offline.maxOfflineSeconds === null
      ? t('offline.unlimited')
      : t('offline.capped', { time: countdown(offline.maxOfflineSeconds) });
}

/** Text to read, starting at the left edge and as tall as it needs; returns where it ends. */
function reading({ ui }: PanelContext, content: Node, name: string, value: string, top: number, x: number, w: number) {
  const label = ui.text(content, name, value, x, 0, w, GUIDE_TEXT_SIZE, GUIDE_TEXT_SIZE, ink);
  label.horizontalAlign = Label.HorizontalAlign.LEFT;
  label.verticalAlign = Label.VerticalAlign.TOP;
  label.enableWrapText = true;
  label.overflow = Label.Overflow.RESIZE_HEIGHT;
  label.updateRenderData(true);
  const height = label.node.getComponent(UITransform)!.height;
  label.node.setPosition(x, top - height / 2);
  return top - height;
}

/** Make a list as long as what was put in it. */
function endAt(content: Node, bottom: number): void {
  const area = content.getComponent(UITransform)!;
  area.height = Math.max(area.height, 24 - bottom);
}

export const welcomePanel: PanelDefinition = {
  title: () => t('welcome.title'),
  fitHeight: ctx => (ctx.width < WIDE_MENU ? Infinity : WIDE_WELCOME_HEIGHT),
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
        88,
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

export const plotsPanel: PanelDefinition = {
  title: () => t('plots.title'),
  render(ctx: PanelContext): void {
    const { app, game, farm: s, ui, width: w } = ctx;
    const nextField = game.nextLockedCrop();
    const plots = s.plots.filter(
        p => game.isActivePlot(p) && (!game.simple || p.group !== 'crop' || p.unlocked || p.id === nextField?.id)
      ),
      content = ctx.list(plots.length * 116);
    const canSelect = !app.session.storageFailed && (!app.session.paused || app.session.pauseBeforeMenu === false);
    plots.forEach((p, i) => {
      const y = -58 - i * 116;
      ui.box(content, 'PlotRow', (w - 80) / 2, y, w - 110, 108, MENU_ROW_COLOR);
      // Against the row's right edge, at w - 95, with the same margin as above and below.
      const buttonX = w - 95 - 87,
        textLeft = (w - 80) * 0.03,
        textW = Math.min((w - 80) * 0.62, buttonX - 75 - 8 - textLeft);
      const text = ui.text(content, 'PlotText', '', textLeft + textW / 2, y, textW, 90, 24, ink);
      ctx.timer(() => {
        if (!text.isValid) return;
        const field = game.simple && p.group === 'crop' && !p.unlocked ? game.fieldUnlockOffer(p.id) : null;
        const status = field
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
        const number =
          p.group === 'crop' ? orderedCrops(s.plots).findIndex(plot => plot.id === p.id) + 1 : (p.cell ?? p.id) + 1;
        text.string = `${t(GROUP_NAMES[p.group])} #${number}${p.cell === null ? t('plots.extension') : ''}\n${status}`;
      });
      ui.button(
        content,
        `plot-${p.id}`,
        !p.unlocked
          ? game.simple && p.group === 'crop'
            ? t('plots.viewField')
            : t('plots.improve')
          : game.isReady(p)
            ? t('plots.harvest')
            : t('plots.select'),
        buttonX,
        y,
        150,
        58,
        () => {
          app.close();
          app.tapPlot(p.id);
        },
        { enabled: canSelect }
      );
    });
  },
};

export const pausePanel: PanelDefinition = {
  title: 'Menu',
  fitHeight: ctx => (ctx.width < WIDE_MENU ? Infinity : WIDE_MENU_HEIGHT),
  render(ctx: PanelContext): void {
    const { app, ui, art, width: w } = ctx,
      settings = app.session.settings;
    // Four across on a wide window, so all eight show without scrolling.
    const cols = w < WIDE_MENU ? 2 : 4,
      content = ctx.list((8 / cols) * 158 + 78),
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
        -80 - Math.floor(i / cols) * 158,
        Math.min(cw - 24, 270),
        144,
        action,
        { icon: art.data.panels.widgets[image].texture }
      )
    );
    const y = -Math.ceil(buttons.length / cols) * 158 - 40;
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
  const buttonY = -h / 2 + 114,
    gap = 24,
    buttonWidth = answers.length > 1 ? (w - 120 - gap) / 2 : Math.min(360, w - 120);
  const top = h / 2 - 105,
    bottom = buttonY + 50;
  ui.text(card, 'Question', body, 0, (top + bottom) / 2, w - 130, top - bottom, 30, ink);
  answers.forEach((answer, i) => {
    const button = ui.button(
      card,
      answer.id,
      answer.title,
      (i - (answers.length - 1) / 2) * (buttonWidth + gap),
      buttonY,
      buttonWidth,
      84,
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
  const bottom = reading(
    ctx,
    content,
    'Help',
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
    88,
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
    const issue = ctx.app.session.online?.issue ?? 'lost',
      reload = issue === 'outdated' || issue === 'signedOut';
    question(ctx, t(`online.${issue}Body`), [
      { id: 'reconnect', title: t(reload ? 'online.reload' : 'online.retry'), action: () => ctx.app.reconnect() },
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
      ui.button(content, id, title, cx, y, w - 160, 88, action, {
        variant: id.startsWith('export') ? 'blue' : 'green',
      });
    };
    const urgentActions: Array<[string, string, () => void]> = [
      ['retry-save', t('save.retry'), () => app.retrySave()],
      ['export-pending', t('save.exportPending'), () => app.exportSave('pending')],
    ];
    if (urgent) urgentActions.forEach(([id, title, action], i) => recoveryButton(id, title, -50 - i * 100, action));
    bottom = reading(
      ctx,
      content,
      'Help',
      [guide(ctx), t('help.newFarm'), t('help.local')].join('\n\n'),
      bottom,
      cx,
      w - 135
    );
    ui.button(content, 'export', t('save.exportJson'), cx, bottom - 72, w - 160, 88, () => app.exportSave(), {
      variant: 'blue',
    });
    ui.button(content, 'import', t('save.importJson'), cx, bottom - 172, w - 160, 88, () => app.importSave(), {
      variant: 'blue',
    });
    ui.button(
      content,
      'save-text',
      t('save.textJson'),
      cx,
      bottom - 272,
      w - 160,
      88,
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
      88,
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

/** Opened by the "+" on the coin wallet: trade diamonds for coin packs, the only coin top-up the farm has. */
export const coinsPanel: PanelDefinition = {
  title: () => t('coins.title'),
  render(ctx: PanelContext): void {
    const { app, farm: s, ui, art, width: w } = ctx,
      packs = ctx.game.coinPacks,
      content = ctx.list(packs.length * 116 + 120, true);
    ui.text(content, 'CoinsHelp', t('coins.help', { count: s.diamonds }), (w - 80) / 2, -40, w - 140, 60, 23, ink);
    packs.forEach((pack, i) => {
      const y = -134 - i * 116,
        affordable = s.diamonds >= pack.diamonds,
        buttonWidth = 200,
        textWidth = w - 95 - 16 - buttonWidth - 12 - 108;
      ui.box(content, 'PackRow', (w - 80) / 2, y, w - 110, 108, MENU_ROW_COLOR);
      art.image(content, art.data.ui.widgets.dollar.texture, 70, y, 56, 56, 'PackCoin');
      ui.text(
        content,
        'PackText',
        t('common.coins', { coins: pack.coins }),
        108 + textWidth / 2,
        y,
        textWidth,
        90,
        28,
        ink
      ).horizontalAlign = Label.HorizontalAlign.LEFT;
      const button = ui.button(
          content,
          `coin-pack-${i}`,
          affordable ? format(pack.diamonds) : t('coins.missing', { count: pack.diamonds - s.diamonds }),
          w - 95 - 16 - buttonWidth / 2,
          y,
          buttonWidth,
          88,
          () => app.act({ type: 'buyCoins', pack: i }, 'Click 1', () => ctx.render()),
          { enabled: affordable, fontSize: 26 }
        ),
        gem = art.plot(button, 'gem', 0, 0, 36, (36 * 108) / 117, 'PackGem');
      ui.centerPair(button.getChildByName('Title')!.getComponent(Label)!, gem, 0, 4, 8, false);
    });
    ctx.footer('coins-close', t('common.close'), () => app.close(), { quiet: true });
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
