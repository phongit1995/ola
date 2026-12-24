import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { cardAsset, CARD_BACK, REACTION_ASSETS, type ReactionKey } from '../../assets';
import backIcon from '../../assets/icons/ic-back.svg';
import chatIcon from '../../assets/icons/ic-chat.svg';
import closeIcon from '../../assets/icons/ic-close.svg';
import eyeIcon from '../../assets/icons/ic-eye.svg';
import hintIcon from '../../assets/icons/ic-hint.svg';
import sendIcon from '../../assets/icons/ic-send.svg';
import wifiOffIcon from '../../assets/icons/ic-wifi-off.svg';
import chopRays from '../../assets/fx/fx-chop-rays.svg';
import { PlayerAvatar } from '../../components/PlayerAvatar';
import { PlayerName } from '../../components/PlayerName';
import { SeatVoice, SpeakerButton } from '../../components/VoiceControls';
import type { FlightOrigin } from '../../helpers/cardFlight';
import { CHAT_TOOL_ICONS, VIEWER_CHAT_OFF_TEXT, VIEWER_CHAT_PLACEHOLDER, canModerateTable, chatKeys } from '../../helpers/chat';
import { HAND_SELECTED_LIFT, handArc, handArcDrop, handLayout, trickLayout } from '../../helpers/cardLayout';
import { atName } from '../../helpers/name';
import { TURN_SECONDS } from '../../logic/constants.gen';
import { cardLabel, sortHand } from '../../logic/cards';
import { canBeat, comboLabel } from '../../logic/beats';
import { detectCombo } from '../../logic/combos';
import { hintPlays } from '../../logic/hints';
import { seatSlots, placeLabel } from '../../helpers/seats';
import { useThirteen, type TableEvent } from '../../store/useThirteen';
import type { PlayerInfo } from '../../../src/sdk';
import { QUICK_CHATS } from './constants';
import { useCardFlight } from './useCardFlight';
import { useElementSize, useElementWidth } from './useElementWidth';
import { localBox, tableRoot } from './localBox';

type HandRects = Map<number, FlightOrigin>;

const URGENT_SECONDS = 5;
const TIMER_RADIUS = 10;
const RING_TICK_MS = 100;
const CENTER_CHROME = 64;
const REVEAL_PER_ROW = 7;

function secondsLeft(deadlineAt: number): number {
  return Math.min(TURN_SECONDS, Math.max(0, Math.ceil((deadlineAt - performance.now()) / 1000)));
}

function useCountdown(deadlineAt: number, active: boolean): number {
  const [left, setLeft] = useState(() => secondsLeft(deadlineAt));
  useEffect(() => {
    if (!active) return;
    const tick = (): void => setLeft(secondsLeft(deadlineAt));
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [deadlineAt, active]);
  return active ? left : TURN_SECONDS;
}

function TurnRing({ seat, children }: { seat: number; children: React.ReactNode }) {
  const turn = useThirteen((s) => s.turn);
  const animating = useThirteen((s) => s.animating);
  const deadlineAt = useThirteen((s) => s.deadlineAt);
  const active = turn === seat && !animating;
  const left = useCountdown(deadlineAt, active);
  const ringRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const ring = ringRef.current;
    if (!active || !ring) return;
    const tick = (): void => {
      const fraction = Math.max(0, Math.min(1, (deadlineAt - performance.now()) / (TURN_SECONDS * 1000)));
      ring.style.setProperty('--ring-elapsed', `${((1 - fraction) * 360).toFixed(1)}deg`);
    };
    tick();
    const id = window.setInterval(tick, RING_TICK_MS);
    return () => {
      window.clearInterval(id);
      ring.style.removeProperty('--ring-elapsed');
    };
  }, [deadlineAt, active]);

  return (
    <span
      ref={ringRef}
      className={'tl-turn-ring' + (active ? ' active' : '') + (active && left <= URGENT_SECONDS ? ' urgent' : '')}
    >
      {children}
    </span>
  );
}

function AwayBadge({ seat }: { seat: number }) {
  const away = useThirteen((s) => s.awaySeats[seat]);
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (away == null) return;
    const tick = (): void => setLeft(Math.max(0, Math.ceil((away - performance.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [away]);
  if (away == null) return null;
  return (
    <span className="tl-away-badge" role="status" aria-label={`Mất kết nối, còn ${left} giây`}>
      <img src={wifiOffIcon} alt="" />
      {left}s
    </span>
  );
}

function SeatReactions({ seat }: { seat: number }) {
  const reactions = useThirteen((s) => s.reactions);
  const mine = reactions.filter((r) => r.seat === seat);
  if (mine.length === 0) return null;
  return (
    <span className="tl-seat-reactions">
      {mine.map((r, i) => (
        <span key={r.key} className="tl-reaction-pop" style={{ '--drift': `${i % 2 ? 8 : -8}px` } as React.CSSProperties}>
          <img src={REACTION_ASSETS[r.type as ReactionKey] ?? REACTION_ASSETS.LIKE} alt="" className="tl-reaction-balloon" />
        </span>
      ))}
    </span>
  );
}

function SeatChatBubble({ seat }: { seat: number }) {
  const bubble = useThirteen((s) => s.chatBubbles.find((item) => item.seat === seat));
  if (!bubble) return null;
  return (
    <span key={bubble.key} className="tl-chat-bubble" role="status">
      <span className="tl-chat-bubble-text">{bubble.text}</span>
    </span>
  );
}

function ChatButton() {
  const setChatOpen = useThirteen((s) => s.setChatOpen);
  const unread = useThirteen((s) => s.chatUnread);
  return (
    <button
      type="button"
      className="tl-icon-btn tl-chat-btn"
      onClick={() => setChatOpen(true)}
      aria-label={unread > 0 ? `Trò chuyện, ${unread} tin chưa đọc` : 'Trò chuyện'}
    >
      <img src={chatIcon} alt="" />
      {unread > 0 && (
        <span key={unread} className="tl-unread-badge" aria-hidden="true">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </button>
  );
}

function RevealedHand({ seat }: { seat: number }) {
  const cards = useThirteen((s) => s.revealHands?.[seat]);
  if (!cards || cards.length === 0) return null;
  return (
    <div
      className="tl-reveal"
      style={{ '--reveal-cols': Math.min(cards.length, REVEAL_PER_ROW) } as React.CSSProperties}
      aria-label={`Bài còn lại: ${cards.map(cardLabel).join(', ')}`}
    >
      {sortHand(cards).map((card) => (
        <img key={card} src={cardAsset(card)} alt="" className="tl-reveal-card" />
      ))}
    </div>
  );
}

function OpponentSeat({ seat }: { seat: number }) {
  const players = useThirteen((s) => s.players);
  const handCounts = useThirteen((s) => s.handCounts);
  const passed = useThirteen((s) => s.passed);
  const quit = useThirteen((s) => s.quit);
  const finishOrder = useThirteen((s) => s.finishOrder);
  const cong = useThirteen((s) => s.cong);
  const passFxSeat = useThirteen((s) => s.passFxSeat);
  const revealed = useThirteen((s) => (s.revealHands?.[seat]?.length ?? 0) > 0);
  const away = useThirteen((s) => s.awaySeats[seat] != null);
  const player = players[seat];
  if (!player) return null;
  const count = handCounts[seat] ?? 0;
  const finishPlace = finishOrder.indexOf(seat);
  const isCong = cong.includes(seat);
  const playing = !quit[seat] && finishPlace < 0 && !isCong;
  return (
    <div className={'tl-opponent' + (quit[seat] ? ' quit' : '') + (away ? ' away' : '')}>
      <span className="tl-seat-avatar" data-seat={seat}>
        <TurnRing seat={seat}>
          <PlayerAvatar name={player.name} vipType={player.vipType} size="md" />
        </TurnRing>
        {playing && !revealed && (
          <span className="tl-count-badge" aria-label={`${count} lá`}>
            <img src={CARD_BACK} alt="" />
            {count}
          </span>
        )}
        <SeatReactions seat={seat} />
        <SeatVoice userId={player.id} name={player.name} />
        <AwayBadge seat={seat} />
      </span>
      <span className="tl-opponent-name">
        <PlayerName name={player.name} />
      </span>
      <span className="tl-seat-status">
        {quit[seat] ? (
          <span className="tl-badge">Đã rời</span>
        ) : finishPlace >= 0 ? (
          <span className="tl-badge tl-badge-gold">{placeLabel(finishPlace + 1, players.length)}</span>
        ) : isCong ? (
          <span className="tl-badge tl-badge-red">Cóng</span>
        ) : passed[seat] || passFxSeat === seat ? (
          <span className="tl-pass-chip">Bỏ lượt</span>
        ) : null}
      </span>
      <SeatChatBubble seat={seat} />
      <RevealedHand seat={seat} />
    </div>
  );
}

function seatOrigin(from: Element | null, seat: number): FlightOrigin | null {
  const root = tableRoot(from);
  const anchor = root?.querySelector<HTMLElement>(`[data-seat="${seat}"]`);
  if (!root || !anchor) return null;
  const box = localBox(anchor, root);
  return { x: box.left + box.width / 2, y: box.top + box.height / 2, width: 0 };
}

const EVENT_HOLD_MS = 1100;

function useEventHold(event: TableEvent | null): boolean {
  const [released, setReleased] = useState(() =>
    event && Date.now() - event.at >= EVENT_HOLD_MS ? event.at : 0,
  );
  useEffect(() => {
    if (!event) return;
    const id = window.setTimeout(() => setReleased(event.at), Math.max(0, EVENT_HOLD_MS - (Date.now() - event.at)));
    return () => window.clearTimeout(id);
  }, [event]);
  return event != null && released !== event.at;
}

function TurnTimer({ deadlineAt }: { deadlineAt: number }) {
  const left = useCountdown(deadlineAt, true);
  const [drain] = useState(() => {
    const remainingMs = Math.max(0, Math.min(TURN_SECONDS * 1000, deadlineAt - performance.now()));
    return { '--timer-from': remainingMs / (TURN_SECONDS * 1000), '--timer-ms': `${Math.round(remainingMs)}ms` };
  });
  return (
    <span className={'tl-turn-timer' + (left <= URGENT_SECONDS ? ' urgent' : '')} role="timer" aria-label={`Còn ${left} giây`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle className="tl-turn-timer-track" cx="12" cy="12" r={TIMER_RADIUS} />
        <circle className="tl-turn-timer-progress" cx="12" cy="12" r={TIMER_RADIUS} style={drain as React.CSSProperties} />
      </svg>
      <span key={left} className="tl-turn-timer-value">
        {left}
      </span>
    </span>
  );
}

function TableTicker() {
  const event = useThirteen((s) => s.tableEvent);
  const turn = useThirteen((s) => s.turn);
  const you = useThirteen((s) => s.you);
  const animating = useThirteen((s) => s.animating);
  const deadlineAt = useThirteen((s) => s.deadlineAt);
  const leading = useThirteen((s) => s.table == null);
  const openingLead = useThirteen((s) => s.openingLead);
  const players = useThirteen((s) => s.players);
  const over = useThirteen((s) => s.result != null);
  const holding = useEventHold(event);
  if (holding && event) {
    return (
      <span key={`event:${event.at}`} className={'tl-ticker ' + event.kind} role="status">
        <span className="tl-ticker-text">
          <PlayerName name={players[event.seat]?.name ?? ''} self={event.seat === you} />
          <span>{event.kind === 'play' ? 'vừa đánh' : 'bỏ lượt'}</span>
        </span>
      </span>
    );
  }
  const player = players[turn];
  if (animating || over || !player) return <span className="tl-ticker pending" aria-hidden="true" />;
  const mine = turn === you;
  return (
    <span key={`turn:${turn}:${deadlineAt}`} className={'tl-ticker turn' + (mine ? ' mine' : '')} role="status">
      <span className="tl-ticker-text">
        <span>{mine ? 'Tới lượt bạn' : 'Tới lượt'}</span>
        {!mine && <PlayerName name={player.name} />}
        {leading && <span>{openingLead ? 'ra bài · thắng ván trước' : 'ra bài'}</span>}
      </span>
      <TurnTimer deadlineAt={deadlineAt} />
    </span>
  );
}

function CenterNotice() {
  const players = useThirteen((s) => s.players);
  const userId = useThirteen((s) => s.user?.id);
  const finishFx = useThirteen((s) => s.finishFx);
  const congFx = useThirteen((s) => s.congFx);
  const selfDisconnected = useThirteen((s) => s.selfDisconnected);
  if (selfDisconnected) {
    return (
      <div className="tl-disconnect-overlay" role="status">
        <img src={wifiOffIcon} alt="" />
        <span>Mất kết nối, đang kết nối lại...</span>
      </div>
    );
  }
  const seat = finishFx ? finishFx.seat : congFx;
  if (seat == null) return null;
  const player = players[seat];
  return (
    <div className={'tl-finish-banner' + (finishFx ? '' : ' cong')} role="status">
      <span className="tl-finish-name">{player?.id === userId ? 'Bạn' : atName(player?.name ?? '')}</span>
      <span>{finishFx ? `về ${placeLabel(finishFx.place, players.length)}!` : 'bị cóng!'}</span>
    </div>
  );
}

function TableCenter({ handRects }: { handRects: RefObject<HandRects> }) {
  const table = useThirteen((s) => s.table);
  const you = useThirteen((s) => s.you);
  const chopFx = useThirteen((s) => s.chopFx);
  const event = useThirteen((s) => s.tableEvent);
  const cellRef = useRef<HTMLDivElement>(null);
  const trickRef = useRef<HTMLDivElement>(null);
  const cell = useElementSize(cellRef);
  const width = useElementWidth(trickRef);
  const cards = table?.cards ?? [];
  const trick = trickLayout(cards.length, width, cell.height > 0 ? cell.height - CENTER_CHROME : undefined);
  useCardFlight(trickRef, table, event?.kind === 'play' ? event.at : 0, trick.cardHeight, trick.angles, (card, by) =>
    (by === you ? handRects.current.get(card) : null) ?? seatOrigin(cellRef.current, by),
  );
  return (
    <div ref={cellRef} className="tl-table-center">
      <div
        className={
          'tl-table-box' + (cards.length > 0 ? ' filled' : '') + (chopFx && Date.now() - chopFx < 900 ? ' chop' : '')
        }
        key={chopFx || 'box'}
      >
        {table && chopFx > 0 && <img className="tl-chop-rays" src={chopRays} alt="" />}
        <div ref={trickRef} className="tl-trick" style={{ height: trick.height + 4 }}>
          {width > 0 &&
            cards.map((card, i) => (
              <img
                key={card}
                src={cardAsset(card)}
                alt={cardLabel(card)}
                className="tl-trick-card"
                style={{
                  left: trick.lefts[i],
                  top: 2 + trick.tops[i],
                  width: trick.cardWidth,
                  transform: `rotate(${trick.angles[i]}deg)`,
                  zIndex: i,
                }}
              />
            ))}
        </div>
        <TableTicker />
      </div>
      <CenterNotice />
    </div>
  );
}

function HandFan({ handRects }: { handRects: RefObject<HandRects> }) {
  const hand = useThirteen((s) => s.hand);
  const selected = useThirteen((s) => s.selected);
  const toggleCard = useThirteen((s) => s.toggleCard);
  const dealing = useThirteen((s) => s.dealing);
  const handRef = useRef<HTMLDivElement>(null);
  const width = useElementWidth(handRef);
  const layout = useMemo(() => handLayout(hand.length, width), [hand.length, width]);
  const lift = Math.round(layout.cardHeight * HAND_SELECTED_LIFT);
  const arcDrop = handArcDrop(layout.cardHeight);
  const firstCardTop = lift + handArc(0, hand.length, layout.cardHeight).drop;

  useLayoutEffect(() => {
    const rects = handRects.current;
    rects.clear();
    const root = tableRoot(handRef.current);
    if (!handRef.current || !root || width === 0) return;
    const box = localBox(handRef.current, root);
    hand.forEach((card, i) => {
      const raised = selected.includes(card) ? lift : 0;
      const { drop } = handArc(i, hand.length, layout.cardHeight);
      rects.set(card, {
        x: box.left + layout.lefts[i] + layout.cardWidth / 2,
        y: box.top + box.height - arcDrop + drop - raised - layout.cardHeight / 2,
        width: layout.cardWidth,
      });
    });
  });

  return (
    <div
      ref={handRef}
      className={'tl-hand' + (dealing ? ' dealing' : '')}
      style={
        { height: layout.cardHeight + lift + arcDrop, '--hand-pull': `${Math.max(0, firstCardTop - 2)}px` } as React.CSSProperties
      }
    >
      {width > 0 && hand.map((card, i) => {
        const isSelected = selected.includes(card);
        const arc = handArc(i, hand.length, layout.cardHeight);
        return (
          <button
            key={card}
            type="button"
            className={'tl-hand-card' + (isSelected ? ' selected' : '')}
            style={{
              width: `${layout.cardWidth}px`,
              left: `${layout.lefts[i]}px`,
              bottom: `${arcDrop}px`,
              transform: `translateY(${arc.drop - (isSelected ? lift : 0)}px) rotate(${arc.angle}deg)`,
              zIndex: i,
              transitionDelay: dealing ? `${i * 40}ms` : '0ms',
            }}
            onClick={() => toggleCard(card)}
            aria-pressed={isSelected}
            aria-label={`${cardLabel(card)}${isSelected ? ', đã chọn' : ''}`}
          >
            <img src={cardAsset(card)} alt="" draggable={false} />
          </button>
        );
      })}
    </div>
  );
}

const NO_SPECTATORS: PlayerInfo[] = [];

function SpectatorDrawer() {
  const spectators = useThirteen((s) => (s.spectators?.matchId === s.matchId ? s.spectators.spectators : NO_SPECTATORS));
  const userId = useThirteen((s) => s.user?.id);
  const owner = useThirteen(canModerateTable);
  const requestViewerKick = useThirteen((s) => s.requestViewerKick);
  const [open, setOpen] = useState(false);
  if (spectators.length === 0) {
    if (open) setOpen(false);
    return null;
  }
  return (
    <>
      {open && (
        <button
          type="button"
          className="tl-viewers-scrim"
          onClick={() => setOpen(false)}
          aria-label="Đóng danh sách người xem"
        />
      )}
      <div className={'tl-viewers' + (open ? ' open' : '')}>
        <button
          type="button"
          className="tl-viewers-tab"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={open ? 'Ẩn danh sách người xem' : `${spectators.length} người đang xem`}
        >
          <img src={eyeIcon} alt="" />
          <span>{spectators.length}</span>
        </button>
        <div className="tl-viewers-panel" inert={!open}>
          <span className="tl-viewers-title">Người đang xem</span>
          <ul className="tl-viewers-list">
            {spectators.map((viewer) => (
              <li key={viewer.id} className="tl-viewers-item">
                <PlayerAvatar name={viewer.name} vipType={viewer.vipType} size="sm" />
                <PlayerName name={viewer.name} self={viewer.id === userId} />
                {owner && (
                  <button
                    type="button"
                    className="tl-chat-tool"
                    aria-label={`Mời ${atName(viewer.name)} ra`}
                    onClick={() => requestViewerKick(viewer.id, viewer.name)}
                  >
                    <img src={CHAT_TOOL_ICONS.kick} alt="" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}

function SpectatorBar() {
  const stopWatching = useThirteen((s) => s.stopWatching);
  return (
    <div className="tl-action-bar tl-spectator-bar">
      <span className="tl-spectator-note">
        <img src={eyeIcon} alt="" />
        <span>Bạn đang xem ván này</span>
      </span>
      <button type="button" className="tl-btn tl-btn-ghost tl-btn-wide" onClick={stopWatching}>
        Rời xem
      </button>
    </div>
  );
}

function HintButton() {
  const hand = useThirteen((s) => s.hand);
  const table = useThirteen((s) => s.table);
  const require3s = useThirteen((s) => s.require3s);
  const turn = useThirteen((s) => s.turn);
  const you = useThirteen((s) => s.you);
  const animating = useThirteen((s) => s.animating);
  const movePending = useThirteen((s) => s.movePending);
  const over = useThirteen((s) => s.result != null);
  const selected = useThirteen((s) => s.selected);
  const suggestPlay = useThirteen((s) => s.suggestPlay);
  const myTurn = turn === you && !animating && !movePending && !over;
  const hints = useMemo(
    () => (myTurn ? hintPlays(hand, table ? detectCombo(table.cards) : null, require3s) : []),
    [myTurn, hand, table, require3s],
  );
  const available = hints.length > 0;
  const picked = [...selected].sort((a, b) => a - b).join(',');
  const step = hints.findIndex((play) => play.join(',') === picked);
  return (
    <button
      type="button"
      className={'tl-hint-btn' + (available ? ' lit' : '')}
      disabled={!available}
      onClick={suggestPlay}
      aria-label="Gợi ý nước đi"
    >
      <img src={hintIcon} alt="" />
      <span>Gợi ý</span>
      {hints.length > 1 && step >= 0 && (
        <span key={step} className="tl-hint-step">
          {step + 1}/{hints.length}
        </span>
      )}
    </button>
  );
}

function SelectionNote() {
  const selected = useThirteen((s) => s.selected);
  const table = useThirteen((s) => s.table);
  const require3s = useThirteen((s) => s.require3s);
  const turn = useThirteen((s) => s.turn);
  const you = useThirteen((s) => s.you);
  const animating = useThirteen((s) => s.animating);
  if (selected.length === 0) return null;
  const combo = detectCombo(selected);
  const myTurn = turn === you && !animating;
  let text = 'Chưa đủ bộ';
  let tone = 'muted';
  if (combo) {
    if (myTurn && require3s && !selected.includes(0)) {
      text = 'Phải có 3♠';
      tone = 'warn';
    } else if (myTurn && table && !canBeat(combo, detectCombo(table.cards))) {
      text = 'Chưa đủ lớn';
      tone = 'warn';
    } else {
      text = comboLabel(combo);
      tone = 'ok';
    }
  }
  return (
    <span className={`tl-select-note ${tone}`} role="status">
      {text}
    </span>
  );
}

function ActionBar({ waitNote }: { waitNote: string | null }) {
  const you = useThirteen((s) => s.you);
  const turn = useThirteen((s) => s.turn);
  const animating = useThirteen((s) => s.animating);
  const movePending = useThirteen((s) => s.movePending);
  const table = useThirteen((s) => s.table);
  const selected = useThirteen((s) => s.selected);
  const canPlaySelected = useThirteen((s) => s.canPlaySelected);
  const playSelected = useThirteen((s) => s.playSelected);
  const passTurn = useThirteen((s) => s.passTurn);
  const clearSelection = useThirteen((s) => s.clearSelection);
  if (waitNote) {
    return (
      <div className="tl-action-bar">
        <span className="tl-wait-note" role="status">
          {waitNote}
        </span>
      </div>
    );
  }
  const myTurn = turn === you && !animating && !movePending;
  const canPlay = myTurn && canPlaySelected();
  const canPass = myTurn && table != null;
  return (
    <div className="tl-action-bar">
      <div className="tl-action-half">
        {selected.length > 0 && (
          <button type="button" className="tl-btn tl-btn-ghost tl-btn-sm" onClick={clearSelection}>
            Bỏ chọn
          </button>
        )}
        <button
          type="button"
          className={'tl-btn tl-btn-wide ' + (canPass ? 'tl-btn-ghost' : 'tl-btn-disabled')}
          disabled={!canPass}
          onClick={passTurn}
        >
          Bỏ lượt
        </button>
      </div>
      <div className="tl-action-half">
        <button
          type="button"
          className={'tl-btn tl-btn-wide ' + (canPlay ? 'tl-btn-gold' : 'tl-btn-disabled')}
          disabled={!canPlay}
          onClick={playSelected}
        >
          Đánh
        </button>
      </div>
    </div>
  );
}

function ChatOverlay() {
  const chatOpen = useThirteen((s) => s.chatOpen);
  const setChatOpen = useThirteen((s) => s.setChatOpen);
  const matchChat = useThirteen((s) => s.matchChat);
  const sendChat = useThirteen((s) => s.sendChat);
  const sendReaction = useThirteen((s) => s.sendReaction);
  const user = useThirteen((s) => s.user);
  const roomOwnerId = useThirteen((s) => s.roomOwnerId || s.room?.ownerId || '');
  const spectating = useThirteen((s) => s.spectating);
  const muted = useThirteen((s) => s.spectating && !s.viewerChat);
  const owner = useThirteen(canModerateTable);
  const viewers = useThirteen((s) => (s.spectators?.matchId === s.matchId ? s.spectators.spectators : NO_SPECTATORS));
  const deleteChat = useThirteen((s) => s.deleteChat);
  const requestViewerKick = useThirteen((s) => s.requestViewerKick);
  const [draft, setDraft] = useState('');
  const logRef = useRef<HTMLDivElement>(null);
  const keys = chatKeys(matchChat);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [matchChat, chatOpen]);

  if (!chatOpen) return null;
  const send = (): void => {
    if (!draft.trim()) return;
    sendChat(draft);
    setDraft('');
  };
  const sendQuick = (text: string): void => {
    sendChat(text);
    setChatOpen(false);
  };
  return (
    <div className="tl-chat-overlay" onClick={(e) => e.target === e.currentTarget && setChatOpen(false)}>
      <div className="tl-chat-panel" role="dialog" aria-modal="true" aria-labelledby="tl-table-chat-title">
        <div className="tl-chat-header">
          <strong id="tl-table-chat-title">Trò chuyện</strong>
          <button type="button" className="tl-chat-close" onClick={() => setChatOpen(false)} aria-label="Đóng trò chuyện">
            <img src={closeIcon} alt="" />
          </button>
        </div>
        <div ref={logRef} className="tl-room-chat-log">
          {matchChat.length === 0 && <span className="tl-chat-hint">Chưa có tin nhắn nào</span>}
          {matchChat.map((msg, index) => {
            const messageId = owner && msg.spectator ? msg.id : undefined;
            const line = (
              <div className="tl-chat-line">
                <b>
                  <PlayerName name={msg.name} self={msg.userId === user?.id} owner={msg.userId === roomOwnerId} />
                  {msg.spectator && <span className="tl-chat-viewer-tag">xem</span>}:
                </b>{' '}
                {msg.text}
              </div>
            );
            if (!messageId) return <Fragment key={keys[index]}>{line}</Fragment>;
            return (
              <div key={keys[index]} className="tl-chat-row">
                {line}
                <span className="tl-chat-tools">
                  {viewers.some((viewer) => viewer.id === msg.userId) && (
                    <button
                      type="button"
                      className="tl-chat-tool"
                      aria-label={`Mời ${atName(msg.name)} ra`}
                      onClick={() => requestViewerKick(msg.userId, msg.name)}
                    >
                      <img src={CHAT_TOOL_ICONS.kick} alt="" />
                    </button>
                  )}
                  <button type="button" className="tl-chat-tool" aria-label="Xoá tin" onClick={() => deleteChat(messageId)}>
                    <img src={CHAT_TOOL_ICONS.delete} alt="" />
                  </button>
                </span>
              </div>
            );
          })}
        </div>
        {!spectating && (
          <div className="tl-reaction-row">
            {(Object.keys(REACTION_ASSETS) as ReactionKey[]).map((key) => (
              <button
                key={key}
                type="button"
                className="tl-reaction-btn"
                onClick={() => {
                  sendReaction(key);
                  setChatOpen(false);
                }}
              >
                <img src={REACTION_ASSETS[key]} alt={key} />
              </button>
            ))}
          </div>
        )}
        {muted ? (
          <p className="tl-chat-muted">{VIEWER_CHAT_OFF_TEXT}</p>
        ) : (
          <>
            <div className="tl-quick-row">
              {QUICK_CHATS.map((text) => (
                <button key={text} type="button" className="tl-quick-chip" onClick={() => sendQuick(text)}>
                  {text}
                </button>
              ))}
            </div>
            <div className="tl-chat-input-row">
              <input
                className="tl-input"
                value={draft}
                maxLength={120}
                placeholder={spectating ? VIEWER_CHAT_PLACEHOLDER : 'Nhập tin nhắn...'}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && send()}
              />
              <button type="button" className="tl-btn tl-btn-gold tl-send-btn" disabled={!draft.trim()} onClick={send}>
                <span>Gửi</span>
                <img src={sendIcon} alt="" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function TableTitle({ spectating, practice }: { spectating: boolean; practice: boolean }) {
  if (spectating) {
    return (
      <span className="tl-table-title tl-watch-title">
        <img src={eyeIcon} alt="" />
        <span>Đang xem</span>
      </span>
    );
  }
  if (practice) {
    return (
      <span className="tl-table-title">
        <span>Tập luyện</span>
      </span>
    );
  }
  return (
    <span className="tl-table-title" aria-label="Tiến Lên Miền Nam">
      <span>Tiến Lên</span>
      <span>Miền Nam</span>
    </span>
  );
}

export function TableScreen() {
  const players = useThirteen((s) => s.players);
  const you = useThirteen((s) => s.you);
  const user = useThirteen((s) => s.user);
  const requestExit = useThirteen((s) => s.requestExit);
  const passFxSeat = useThirteen((s) => s.passFxSeat);
  const passed = useThirteen((s) => s.passed);
  const finishOrder = useThirteen((s) => s.finishOrder);
  const cong = useThirteen((s) => s.cong);
  const practice = useThirteen((s) => s.practice != null);
  const spectating = useThirteen((s) => s.spectating);
  const revealing = useThirteen((s) => s.revealHands != null);
  const anchor = spectating ? 0 : you;

  const slots = seatSlots(players.length, anchor);
  const seatsBySlot = new Map<string, number>();
  slots.forEach((slot, seat) => seatsBySlot.set(slot, seat));
  const leftSeat = seatsBySlot.get('left');
  const topSeat = seatsBySlot.get('top');
  const rightSeat = seatsBySlot.get('right');
  const bottomSeat = spectating ? anchor : null;
  const myPlace = finishOrder.indexOf(you);
  const myCong = cong.includes(you);
  const waitNote = myCong
    ? 'Bạn bị cóng · chờ ván kết thúc'
    : myPlace >= 0
      ? `Bạn đã về ${placeLabel(myPlace + 1, players.length)} · chờ ván kết thúc`
      : null;
  const handRects = useRef<HandRects>(new Map());

  return (
    <div className="tl-screen tl-table-screen">
      <div className="tl-topbar">
        <button type="button" className="tl-icon-btn" onClick={requestExit} aria-label={spectating ? 'Rời xem' : 'Rời ván'}>
          <img src={backIcon} alt="" />
        </button>
        <TableTitle spectating={spectating} practice={practice} />
        <div className="tl-topbar-actions">
          <SpeakerButton />
          <ChatButton />
        </div>
      </div>

      <div
        className={
          'tl-felt' +
          (players.length >= 4 ? ' full' : players.length === 3 ? ' trio' : '') +
          (spectating ? ' watching' : '') +
          (revealing ? ' revealing' : '')
        }
      >
        {topSeat != null && (
          <div className="tl-seat-slot top">
            <OpponentSeat seat={topSeat} />
          </div>
        )}
        {leftSeat != null && (
          <div className="tl-seat-slot left">
            <OpponentSeat seat={leftSeat} />
          </div>
        )}
        {rightSeat != null && (
          <div className="tl-seat-slot right">
            <OpponentSeat seat={rightSeat} />
          </div>
        )}
        {bottomSeat != null && (
          <div className="tl-seat-slot bottom">
            <OpponentSeat seat={bottomSeat} />
          </div>
        )}
        <TableCenter handRects={handRects} />
        <SpectatorDrawer />
      </div>

      {spectating ? (
        <div className="tl-bottom">
          <SpectatorBar />
        </div>
      ) : (
        <div className="tl-bottom">
          <div className="tl-my-row">
            <span className="tl-seat-avatar" data-seat={you}>
              <TurnRing seat={you}>
                <PlayerAvatar name="Bạn" vipType={user?.vipType ?? players[you]?.vipType} size="md" />
              </TurnRing>
              <SeatReactions seat={you} />
              <SeatChatBubble seat={you} />
              {user && <SeatVoice userId={user.id} name="Bạn" self />}
            </span>
            <div className="tl-my-info">
              <span className="tl-my-name">Bạn</span>
              {myPlace >= 0 ? (
                <span className="tl-badge tl-badge-gold">{placeLabel(myPlace + 1, players.length)}</span>
              ) : myCong ? (
                <span className="tl-badge tl-badge-red">Cóng</span>
              ) : passed[you] || passFxSeat === you ? (
                <span className="tl-pass-chip">Bỏ lượt</span>
              ) : (
                <SelectionNote />
              )}
            </div>
            {!waitNote && <HintButton />}
          </div>
          <HandFan handRects={handRects} />
          <ActionBar waitNote={waitNote} />
        </div>
      )}
      <ChatOverlay />
    </div>
  );
}
