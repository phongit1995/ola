import type { CSSProperties } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { JAIL_MAX_TURNS } from '../logic/constants';
import { formatMoney } from '../helpers/format';
import { seatColor, SEAT_TINTS } from '../helpers/player';
import { turnKey, useTycoon } from '../store/useTycoon';
import { UiAvatar, UiButton } from './Ui';

export function ActionDock() {
  const { view, you, players, myTurn, replaying, movePending, turnExpired, practice, spectating, offline, acted, result, sendMove, setReviewing } = useTycoon(
    useShallow((s) => ({
      view: s.view,
      you: s.you,
      players: s.players,
      myTurn: s.myTurn,
      replaying: s.replaying,
      movePending: s.movePending,
      turnExpired: s.turnExpired,
      practice: s.practice,
      spectating: s.spectating,
      offline: s.selfDisconnected,
      acted: s.actedTurn === turnKey(s.matchId, s.view),
      result: s.result,
      sendMove: s.sendMove,
      setReviewing: s.setReviewing,
    })),
  );
  if (!view) return <div className="ty-dock" />;
  if (result) {
    return (
      <div className="ty-dock">
        <UiButton tone="gold" size="lg" block onClick={() => setReviewing(false)}>
          Xem kết quả
        </UiButton>
      </div>
    );
  }
  if (view.finished) return <div className="ty-dock ty-dock-wait"><span className="ty-dock-wait-text">Ván đã kết thúc</span></div>;
  const me = view.players[you];
  const busy = movePending || replaying;
  const canAct = myTurn && !busy && !me?.bankrupt && !turnExpired;

  const waiting = (seat: number, text: string) => (
    <div className="ty-dock ty-dock-wait" style={{ '--seat': seatColor(seat), '--seat-tint': SEAT_TINTS[seat] } as CSSProperties}>
      <UiAvatar src={players[seat]?.avatar} size={30} ring={seatColor(seat)} />
      <span className="ty-dock-wait-text">{text}</span>
      <span className="ty-s6-thinking" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </div>
  );

  if (!myTurn || me?.bankrupt) return waiting(view.turn, me?.bankrupt ? 'Bạn đã phá sản, đang xem tiếp' : `${spectating ? 'Đang xem · ' : ''}${players[view.turn]?.name ?? '?'} đang đi`);
  if (turnExpired) return <div className="ty-dock ty-dock-wait"><span className="ty-dock-wait-text ty-dock-warn">{practice ? 'Hết giờ, máy đi thay bạn…' : 'Hết giờ, hệ thống đang đi thay bạn…'}</span></div>;
  if (offline) return <div className="ty-dock ty-dock-wait"><span className="ty-dock-wait-text ty-dock-warn">Chờ nối lại để đi tiếp</span></div>;
  if (!canAct) return waiting(you, 'Bạn đang đi');

  switch (view.phase) {
    case 'roll':
      return (
        <div className="ty-dock">
          <UiButton tone="gold" size="lg" block icon="dice" onClick={() => sendMove({ type: 'ROLL' })}>
            {me.doubles > 0 ? 'Gieo thêm (đôi!)' : 'Gieo xúc xắc'}
          </UiButton>
        </div>
      );
    case 'jail':
      return (
        <div className="ty-dock ty-dock-wait">
          <span className="ty-dock-wait-text">
            Đang ở tù · lần {me.jailTurns + 1}/{JAIL_MAX_TURNS}
          </span>
        </div>
      );
    case 'decide':
    case 'takeover':
      return (
        <div className="ty-dock ty-dock-wait">
          <span className="ty-dock-wait-text">{view.phase === 'takeover' ? 'Mua lại ô này?' : 'Mua ô này?'}</span>
        </div>
      );
    case 'festival':
      return (
        <div className="ty-dock">
          <UiButton block onClick={() => sendMove({ type: 'DECLINE' })}>
            Bỏ qua
          </UiButton>
        </div>
      );
    case 'travel':
      return (
        <div className="ty-dock">
          <UiButton block onClick={() => sendMove({ type: 'DECLINE' })}>
            Không bay, ở lại
          </UiButton>
        </div>
      );
    case 'manage':
      if (!acted) {
        return (
          <div className="ty-dock">
            <UiButton tone="gold" size="lg" block onClick={() => sendMove({ type: 'END_TURN' })}>
              {me.doubles > 0 && !me.inJail ? 'Đi tiếp (đôi!)' : 'Kết thúc lượt'}
            </UiButton>
          </div>
        );
      }
      return waiting(you, me.doubles > 0 && !me.inJail ? 'Được đôi, chuẩn bị gieo tiếp' : 'Hết lượt, sang người tiếp theo');
    case 'debt':
      return (
        <div className="ty-dock ty-dock-wait">
          <span className="ty-dock-wait-text ty-dock-warn">Bạn đang nợ {formatMoney(view.debt?.amount ?? 0)}</span>
        </div>
      );
    case 'card':
      return (
        <div className="ty-dock ty-dock-wait">
          <span className="ty-dock-wait-text">Đọc thẻ trên bàn</span>
        </div>
      );
    default:
      return <div className="ty-dock" />;
  }
}
