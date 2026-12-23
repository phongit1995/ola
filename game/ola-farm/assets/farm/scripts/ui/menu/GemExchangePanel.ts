import { Button, EditBox, Label, Node, Sprite, UITransform } from 'cc';
import { Ui } from '../../render/Ui';
import { format } from '../../core/Format';
import { ink } from '../../render/constants/Ui.constants';
import { PANEL_ERROR, PANEL_MUTED } from '../shared/PanelPalette.constants';
import type { PanelContext, PanelDefinition } from '../shared/PanelContext.types';
import { fitLine, goldenIsland, saleLayout, softButton, softFace } from '../inventory/SoftUi';
import { t } from '../../core/i18n/I18n';
import { MAX_GEMS, SHORT_GEMS } from './GemExchangePanel.constants';

/** Digits the player typed, read as whole KEN; anything else is ignored. */
function typedKen(text: string): number {
  const digits = text.replace(/\D/g, '').slice(0, 9);
  return digits ? Number(digits) : 0;
}

/**
 * Diamonds only come from KEN, the Ola currency: a transfer form from the KEN wallet to the diamond wallet.
 * The server debits KEN and adds the diamonds. Without a server farm, or while Ola keeps the exchange closed, the
 * button only explains that it opens later.
 */
export const gemsPanel: PanelDefinition = {
  title: () => t('gems.title'),
  render(ctx: PanelContext): void {
    const { app, state, game, ui, art, card, farm: s } = ctx,
      layout = saleLayout(ctx),
      { unit: u, height: h, contentWidth: cw } = layout,
      short = h < SHORT_GEMS.below,
      exchange = game.catalog.economy!.kenExchange,
      rate = exchange.kenPerDiamond,
      ken = app.ken,
      maxGems = ken === null ? null : Math.min(MAX_GEMS, Math.floor(ken / rate));
    // The amount is kept in whole diamonds, so the KEN spent is always a multiple of the rate.
    const gems = Math.max(0, Math.min(MAX_GEMS, state.gemAmount));
    state.gemAmount = gems;
    const top = h / 2;
    // The same pink gem as the HUD and the factory boost prices, and Ola's own gold "K" coin for KEN.
    const gem = (parent: Node, x: number, y: number, size: number, name: string) =>
        art.plot(parent, 'gem', x * u, y * u, size * u, ((size * 108) / 117) * u, name),
      kenCoin = (parent: Node, x: number, y: number, size: number, name: string) =>
        art.plot(parent, 'ken', x * u, y * u, size * u, size * u, name);

    // A short screen puts the quick amounts beside the field and drops the lines that only explain.
    const stacked = short && cw < SHORT_GEMS.rowWidth && h >= SHORT_GEMS.height + SHORT_GEMS.chipsRow,
      bare = h < SHORT_GEMS.height,
      extra = stacked ? SHORT_GEMS.chipsRow : bare ? -SHORT_GEMS.walletsRow : 0,
      gap = short ? Math.max(0, (h - (bare ? SHORT_GEMS.bareHeight : SHORT_GEMS.height + extra)) / 4) : 0;
    if (!short) ui.text(card, 'GemRule', t('gems.rule'), 0, (top - 77) * u, cw * u, 36 * u, 13 * u, PANEL_MUTED);

    // From the KEN wallet → to the diamond wallet.
    const walletY = top - (short ? SHORT_GEMS.wallets + gap : 132),
      walletH = short ? 44 : 60,
      arrow = 34,
      walletW = (cw - arrow) / 2;
    for (const [side, title, value] of [
      [-1, t('gems.fromKen'), ken === null ? '—' : format(ken)],
      [1, t('gems.toGems'), format(s.diamonds)],
    ] as const) {
      if (bare) break;
      const x = (side * (walletW + arrow)) / 2,
        box = ui.node(card, side < 0 ? 'FromKen' : 'ToGems', x * u, walletY * u, walletW * u, walletH * u);
      softFace(ctx, box, 'material', walletW, walletH, u);
      const textX = 17;
      if (side < 0) kenCoin(box, -walletW / 2 + 22, 0, 28, 'KenCoin');
      else gem(box, -walletW / 2 + 22, 0, 30, 'Gem');
      fitLine(
        ui.text(box, 'Label', title, textX * u, 10 * u, (walletW - 12 - textX * 2) * u, 16 * u, 11 * u, PANEL_MUTED)
      );
      fitLine(ui.text(box, 'Value', value, textX * u, -9 * u, (walletW - 12 - textX * 2) * u, 22 * u, 18 * u, ink));
    }
    if (!bare) ui.text(card, 'TransferArrow', '→', 0, walletY * u, arrow * u, 30 * u, 24 * u, PANEL_MUTED);

    // The KEN to transfer: typed, or picked from the quick amounts.
    const captionY = walletY - walletH / 2 - 18,
      inputY = short ? top - SHORT_GEMS.amount - (bare ? extra : 0) - gap * 2 : captionY - 32,
      inputH = 44,
      inputW = short && !stacked ? cw * SHORT_GEMS.fieldShare : cw,
      inputX = (inputW - cw) / 2;
    if (!short)
      fitLine(
        ui.text(card, 'KenCaption', t('gems.amountCaption'), 0, captionY * u, cw * u, 18 * u, 13 * u, PANEL_MUTED)
      );
    const field = ui.node(card, 'ken-amount', inputX * u, inputY * u, inputW * u, inputH * u);
    softFace(ctx, field, 'info', inputW, inputH, u);
    // EditBox stretches its text over its whole node, so in a narrow field that node starts after the coin.
    const coinRoom = inputW < SHORT_GEMS.narrowField ? SHORT_GEMS.coinRoom : 0,
      typedW = inputW - coinRoom,
      typed = ui.node(field, 'Typed', (coinRoom / 2) * u, 0, typedW * u, inputH * u);
    const edit = ui.textField(
      typed,
      ui.text(typed, 'InputLabel', '', 0, 0, (typedW - 24) * u, (inputH - 8) * u, 20 * u, ink),
      ui.text(
        typed,
        'Placeholder',
        t('gems.placeholder'),
        0,
        0,
        (typedW - 24) * u,
        (inputH - 8) * u,
        16 * u,
        PANEL_MUTED
      )
    );
    edit.inputMode = EditBox.InputMode.NUMERIC;
    edit.maxLength = 11;
    edit.string = gems ? format(gems * rate) : '';
    kenCoin(field, -inputW / 2 + 24, 0, 26, 'KenCoin');
    typed.active = true;

    const chipsY = stacked ? inputY - extra : short ? inputY : inputY - inputH / 2 - 30,
      chipsW = short && !stacked ? cw - inputW - 6 : cw,
      chips = [
        ...exchange.packs
          .slice(0, Math.max(0, Math.floor((chipsW + 6) / (SHORT_GEMS.minChip + 6)) - 1))
          .map(pack => ({ id: 'ken-chip-' + pack, gems: pack })),
        { id: 'ken-chip-all', gems: -1 },
      ],
      chipW = (chipsW - 6 * (chips.length - 1)) / chips.length;
    chips.forEach((chip, i) => {
      const all = chip.gems < 0,
        value = all ? (maxGems ?? 0) : chip.gems,
        selected = !all && value === gems;
      softButton(
        ctx,
        card,
        chip.id,
        all ? t('common.all') : format(value * rate),
        (cw - chipsW) / 2 + (i - (chips.length - 1) / 2) * (chipW + 6),
        chipsY,
        chipW,
        44,
        () => {
          state.gemAmount = value;
          ctx.render();
        },
        { enabled: !all || !!maxGems, primary: selected, size: 13 }
      );
    });

    // What the transfer gives, and whether the balance covers it.
    const receiveY = short ? top - SHORT_GEMS.receive - extra - gap * 3 : chipsY - 48,
      receive = ui.text(card, 'GemReceive', '', 0, receiveY * u, (cw - 40) * u, 26 * u, 18 * u, ink),
      receiveGem = gem(card, 0, receiveY, 26, 'ReceiveGem');
    receive.enableWrapText = false;
    receive.overflow = Label.Overflow.NONE;
    const note = ui.text(
      card,
      'GemNote',
      '',
      0,
      (receiveY - (short ? 20 : 26)) * u,
      cw * u,
      18 * u,
      12 * u,
      PANEL_MUTED
    );
    fitLine(note);
    // Why no transfer can start at all; the button then says so instead of looking ready.
    const online = app.session.online,
      // Inside Ola (it reports the KEN) but on the farm of the device: "open the Ola app" would send the player nowhere.
      closed: { button: string; note?: string } | null = !online
        ? ken === null
          ? { button: t('gems.openInOlaButton') }
          : { button: t('gems.deviceFarmButton'), note: t('gems.deviceFarm') }
        : !online.exchangeOpen
          ? { button: t('gems.closedButton'), note: t('gems.closed') }
          : null;
    const describe = (amount: number): void => {
      const cost = amount * rate,
        missing = ken !== null && cost > ken;
      receive.string = t('gems.receive', { count: format(amount) });
      // The gem sits right before the text; centre the pair by the text's measured width.
      receive.updateRenderData(true);
      const textW = receive.node.getComponent(UITransform)!.width,
        gap = 8 * u,
        iconW = 26 * u,
        start = -(iconW + gap + textW) / 2;
      receiveGem.setPosition(start + iconW / 2, receiveY * u);
      receive.node.setPosition(start + iconW + gap + textW / 2, receiveY * u);
      note.string =
        closed?.note ??
        (amount === 0
          ? t('gems.minimum', { rate: format(rate) })
          : missing
            ? t('gems.missingKen', { ken: format(cost - ken!) })
            : t('gems.uses', { ken: format(cost), rate: format(rate) }));
      note.color = missing && !closed?.note ? PANEL_ERROR : PANEL_MUTED;
    };
    describe(gems);
    const typedGems = (): number => Math.min(MAX_GEMS, Math.floor(typedKen(edit.string) / rate));
    const arriving = online?.arriving ?? 0,
      lacking = (amount: number): boolean => ken !== null && ken < amount * rate,
      ready = (amount: number): boolean => !closed && amount > 0 && !arriving && !lacking(amount),
      titleFor = (amount: number): string =>
        closed
          ? closed.button
          : arriving
            ? t('gems.transferring')
            : lacking(amount)
              ? t('gems.shortButton')
              : amount > 0
                ? t('gems.transferAmount', { ken: format(amount * rate) })
                : t('gems.transfer');
    const transfer = softButton(
      ctx,
      card,
      'gem-transfer',
      titleFor(gems),
      0,
      layout.buttonY,
      layout.buttonWidth,
      layout.buttonHeight,
      () => {
        // What the field says now: the form may not have been redrawn since the last key.
        const amount = edit.isValid ? typedGems() : gems;
        if (ready(amount) && online?.buyDiamonds(amount)) state.gemAmount = 0;
      },
      { primary: true, size: 16, enabled: ready(gems) }
    );
    const transferTitle = transfer.getChildByName('Title')!.getComponent(Label)!,
      transferFace = transfer.getChildByName('Face')!.getComponent(Sprite)!;
    // Typing updates the preview and the button live, so the button never names an amount other than the one typed;
    // leaving the field rounds to whole diamonds and redraws the form.
    edit.node.on(EditBox.EventType.TEXT_CHANGED, () => {
      const amount = typedGems();
      describe(amount);
      transferTitle.string = titleFor(amount);
      transferFace.grayscale = !ready(amount);
      Ui.outline(transferTitle, ready(amount));
      transfer.getComponent(Button)!.interactable = ready(amount);
    });
    edit.node.on(EditBox.EventType.EDITING_DID_ENDED, () => {
      state.gemAmount = typedGems();
      // Removing the focused field also ends the editing; a redraw is then already under way.
      if (edit.node.activeInHierarchy && state.view === 'gems') ctx.render();
    });
    goldenIsland(ctx, card);
  },
};
