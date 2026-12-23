import type { CSSProperties } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BOARD, GROUP_LABEL } from '../logic/board';
import { LEVEL_NAMES } from '../logic/constants';
import { takeoverPrice } from '../logic/engine';
import { formatMoney } from '../helpers/format';
import { useTycoon } from '../store/useTycoon';
import { groupColor, rentLadder, SeatTag, TileThumb } from './DeedParts';
import { CashAfter } from './CashAfter';
import { DialogClock } from './DialogClock';
import { UiButton, UiModal } from './Ui';

export function BuyModal() {
  const { view, you, cash, myTurn, replaying, movePending, turnExpired, sendMove } = useTycoon(
    useShallow((s) => ({
      view: s.view,
      you: s.you,
      cash: s.cash,
      myTurn: s.myTurn,
      replaying: s.replaying,
      movePending: s.movePending || s.selfDisconnected,
      turnExpired: s.turnExpired,
      sendMove: s.sendMove,
    })),
  );
  const me = view?.players[you];
  if (!view || !me || !myTurn || replaying || turnExpired || me.bankrupt) return null;
  if (view.phase !== 'decide' && view.phase !== 'takeover') return null;

  const idx = me.pos;
  const tile = BOARD[idx];
  const takeover = view.phase === 'takeover';
  const price = takeover ? takeoverPrice(view, idx) : tile.price ?? 0;
  const myCash = cash[you] ?? me.cash;
  const short = myCash < price;
  const tileState = view.tiles[idx];
  const street = tile.kind === 'street';
  const afterBuying = { ...view, tiles: view.tiles.map((state, at) => (at === idx ? { ...state, owner: you } : state)) };

  return (
    <UiModal
      kicker={takeover ? 'Mua lại đất' : tile.group ? GROUP_LABEL[tile.group] : 'Mua đất'}
      title={tile.name}
      aside={<DialogClock />}
      icon={<TileThumb idx={idx} className="ty-buy-thumb" />}
      actions={
        <>
          <UiButton disabled={movePending} onClick={() => sendMove({ type: 'DECLINE' })}>
            Bỏ qua
          </UiButton>
          <UiButton tone="gold" price={price} disabled={movePending || short} onClick={() => sendMove({ type: takeover ? 'TAKEOVER' : 'BUY' })} data-dialog-initial-focus>
            {takeover ? 'Mua lại' : 'Mua'}
          </UiButton>
        </>
      }
    >
      <div className="ty-buy" style={{ '--group': groupColor(idx) } as CSSProperties}>
        {takeover ? (
          <p className="ty-buy-keep">
            <span className="ty-buy-from">
              Của <SeatTag seat={tileState.owner} />
            </span>
            {street ? (
              <span>
                Nhận luôn <b>{LEVEL_NAMES[tileState.houses]}</b>
              </span>
            ) : null}
          </p>
        ) : null}
        <p className="ty-buy-rents-title">Tiền thuê theo cấp</p>
        <ul className="ty-buy-rents" aria-label="Tiền thuê theo cấp">
          {rentLadder(afterBuying, idx).map((step) => (
            <li key={step.label} className={takeover && step.active ? 'ty-buy-rent-on' : undefined}>
              <span>{step.label}</span>
              <b>{formatMoney(step.rent)}</b>
            </li>
          ))}
        </ul>
        <CashAfter cash={myCash} change={-price} verb="Mua xong" />
      </div>
    </UiModal>
  );
}
