import { useEffect, useId, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BOARD } from '../logic/board';
import { LEVEL_NAMES } from '../logic/constants';
import { housesRefund, levelCost } from '../logic/engine';
import { canSell } from '../logic/rules-hint';
import { formatMoney } from '../helpers/format';
import { SeatTag, TileThumb } from './DeedParts';
import { houseArt } from './art';
import { DialogClock } from './DialogClock';
import { MoneyBadge, UiButton } from './Ui';
import { useDialogFocus } from './useDialogFocus';
import { useTycoon, type NoticeState } from '../store/useTycoon';

const DEBT_ROWS = 3;

export function DebtModal() {
  const { view, you, movePending, offline, replaying, turnExpired, sendMove, showNotice, closeNotice } = useTycoon(
    useShallow((s) => ({
      view: s.view,
      you: s.you,
      movePending: s.movePending,
      offline: s.selfDisconnected,
      replaying: s.replaying,
      turnExpired: s.turnExpired,
      sendMove: s.sendMove,
      showNotice: s.showNotice,
      closeNotice: s.closeNotice,
    })),
  );
  const titleId = useId();
  const confirmRef = useRef<NoticeState | null>(null);
  const debt = view?.phase === 'debt' && view.debt?.by === you ? view.debt : null;
  const [selling, setSelling] = useState(false);
  const debtKey = debt ? `${debt.by}:${debt.creditor}:${debt.amount}:${debt.reason}` : null;
  const processing = movePending || replaying;
  if (!processing && selling) setSelling(false);
  const hidden = !debt || (processing && !selling);
  const ref = useDialogFocus<HTMLDivElement>({ enabled: !hidden });
  useEffect(
    () => () => {
      if (confirmRef.current) closeNotice(confirmRef.current);
      confirmRef.current = null;
    },
    [debtKey, closeNotice],
  );
  if (!view || !debt || hidden) return null;
  const myCash = view.players[you].cash;
  const busy = processing || offline || turnExpired;
  const sell = (tile: number) => {
    setSelling(true);
    sendMove({ type: 'SELL_HOUSE', tile });
  };
  const houses = view.tiles.map((t, idx) => ({ idx, ...t })).filter((t) => t.owner === you && t.houses > 0);
  const liquidation = houses.reduce((sum, t) => sum + housesRefund(t.idx, t.houses), 0);
  const canPay = myCash >= debt.amount;
  const hopeless = myCash + liquidation < debt.amount;
  const missing = Math.max(0, debt.amount - myCash);
  const scale = Math.max(debt.amount, myCash + liquidation, 1);
  const cashPart = Math.min(100, (myCash / scale) * 100);
  const sellPart = Math.min(100 - cashPart, (liquidation / scale) * 100);
  const target = (debt.amount / scale) * 100;

  const askBankrupt = () => {
    const confirm: NoticeState = {
      kind: 'confirm',
      tone: 'danger',
      title: 'Tuyên bố phá sản',
      body: debt.creditor >= 0 ? 'Toàn bộ đất sẽ chuyển cho chủ nợ và bạn rời cuộc chơi. Chắc chứ?' : 'Toàn bộ đất sẽ trả về ngân hàng và bạn rời cuộc chơi. Chắc chứ?',
      okLabel: 'Phá sản',
      onOk: () => sendMove({ type: 'DECLARE_BANKRUPT' }),
    };
    confirmRef.current = confirm;
    showNotice(confirm);
  };

  return (
    <div className="ui-modal-layer">
      <div className="ui-scrim" aria-hidden="true" />
      <div ref={ref} className="ui-panel ui-modal ty-debt" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <header className="ty-debt-head">
          <span className="ty-debt-title">
            <span className="ui-kicker">
              Phải trả {formatMoney(debt.amount)} cho
            </span>
            <SeatTag seat={debt.creditor} />
          </span>
          <DialogClock />
        </header>
        <h2 id={titleId} className={`ty-debt-amount ${canPay ? 'ty-debt-amount-ok' : ''}`}>
          {canPay ? (
            'Đủ tiền trả'
          ) : (
            <>
              Còn thiếu <MoneyBadge amount={missing} />
            </>
          )}
        </h2>

        <div className="ty-debt-meter" aria-hidden="true">
          <i className="ty-debt-meter-cash" style={{ width: `${cashPart}%` }} />
          <i className="ty-debt-meter-sell" style={{ left: `${cashPart}%`, width: `${sellPart}%` }} />
          <b style={{ left: `${target}%` }} />
        </div>
        <p className="ty-debt-legend">
          <span>
            <i className="ty-debt-dot-cash" /> Đang có {formatMoney(myCash)}
          </span>
          <span>
            <i className="ty-debt-dot-sell" /> Bán hết nhà +{formatMoney(liquidation)}
          </span>
        </p>

        {houses.length > 0 ? (
          <ul className={`ty-debt-list ${houses.length > DEBT_ROWS ? 'ty-debt-list-more' : ''}`}>
            {houses.map((t) => {
              const hint = canSell(view, you, t.idx);
              const art = houseArt(t.houses);
              return (
                <li key={t.idx}>
                  <TileThumb idx={t.idx} />
                  <span>
                    <b>{BOARD[t.idx].name}</b>
                    <small>{LEVEL_NAMES[t.houses]}</small>
                  </span>
                  {art ? <img className="ty-debt-house" src={art} alt="" draggable={false} /> : null}
                  <UiButton size="sm" gain={Math.floor(levelCost(t.idx, t.houses) / 2)} disabled={busy || !hint.ok} title={hint.ok ? undefined : hint.reason} aria-label={`Bán một cấp ${BOARD[t.idx].name}, nhận ${formatMoney(Math.floor(levelCost(t.idx, t.houses) / 2))}`} onClick={() => sell(t.idx)}>
                    Bán
                  </UiButton>
                </li>
              );
            })}
          </ul>
        ) : null}

        {hopeless ? <p className="ty-deed-note ty-deed-note-coral">Bán hết nhà vẫn không đủ.</p> : null}

        <div className="ty-debt-actions">
          {hopeless ? null : canPay ? (
            <UiButton tone="gold" size="lg" block price={debt.amount} disabled={busy} onClick={() => sendMove({ type: 'PAY_DEBT' })} data-dialog-initial-focus>
              Trả
            </UiButton>
          ) : (
            <UiButton tone="gold" size="lg" block disabled={busy} onClick={() => sendMove({ type: 'SETTLE_DEBT' })} data-dialog-initial-focus>
              Bán tự động và trả
            </UiButton>
          )}
          <UiButton tone={hopeless ? 'red' : 'paper'} size={hopeless ? 'lg' : 'sm'} block={hopeless} className="ty-debt-bankrupt" disabled={busy} onClick={askBankrupt}>
            Phá sản
          </UiButton>
        </div>
      </div>
    </div>
  );
}
