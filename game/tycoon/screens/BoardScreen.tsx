import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ActionDock } from '../components/ActionDock';
import { SelfMicButton, SpeakerMenuItem } from '../components/VoiceControls';
import { AssetsSheet } from '../components/AssetsSheet';
import { Board } from '../components/Board';
import { BoardCenter } from '../components/BoardCenter';
import { BuyModal } from '../components/BuyModal';
import { JailModal } from '../components/JailModal';
import { DebtModal } from '../components/DebtModal';
import { FeedBar } from '../components/FeedBar';
import { ChatSheet, ReactionBubbles } from '../components/MatchChat';
import { TyIcon } from '../components/TyIcon';
import { KenBadge, UiAvatar, UiButton, UiIconButton } from '../components/Ui';
import { WinProgress } from '../components/WinProgress';
import { PlayerPods } from '../components/PlayerPods';
import { TileSheet } from '../components/TileSheet';
import { LogSheet } from '../components/LogSheet';
import { ViewersSheet } from '../components/ViewersSheet';
import { awayOpponents, awayText } from '../helpers/awaySeats';
import { attachParticles } from '../fx/particles';
import { MAX_ROUNDS, TIME_LIMIT_MS } from '../logic/constants';
import { canBuild } from '../logic/rules-hint';
import { turnKey, useTycoon } from '../store/useTycoon';
import bgUrl from '../assets/lobby/bg-board-pixel.webp';
import logoUrl from '../assets/lobby/logo.webp';

const BOARD_MIN = 260;
const BOARD_MAX = 600;
const BOARD_FRAME = 4;
const BOARD_BLEED = 8;
const LAYOUT_SPARE = { tall: 430, mid: 358 } as const;

type BoardLayout = 'tall' | 'mid' | 'compact';

function layoutFor(spare: number): BoardLayout {
  if (spare >= LAYOUT_SPARE.tall) return 'tall';
  return spare >= LAYOUT_SPARE.mid ? 'mid' : 'compact';
}

function ConnectionBanner() {
  const { awaySeats, selfDisconnected, players, you, view } = useTycoon(
    useShallow((s) => ({ awaySeats: s.awaySeats, selfDisconnected: s.selfDisconnected, players: s.players, you: s.you, view: s.view })),
  );
  const [now, setNow] = useState(() => Date.now());
  const away = awayOpponents(awaySeats, view?.players ?? [], you);
  useEffect(() => {
    if (away.length === 0) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [away.length]);
  if (selfDisconnected) {
    return (
      <div className="ty-net-banner ty-net-banner-self" role="status">
        <TyIcon name="wifi-off" size={16} />
        Mất kết nối, đang nối lại…
      </div>
    );
  }
  if (away.length === 0) return null;
  const first = players[away[0].seat];
  return (
    <div className="ty-net-banner" role="status">
      {away.length === 1 ? (
        <>
          <UiAvatar src={first?.avatar} size={20} />
          <span className="ty-net-banner-name">@{first?.name ?? '?'}</span>
        </>
      ) : (
        <TyIcon name="wifi-off" size={16} />
      )}
      <span className="ty-net-banner-text">{awayText(away, now)}</span>
    </div>
  );
}

function GameClock() {
  const startedAt = useTycoon((s) => s.startedAt);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = Math.max(0, TIME_LIMIT_MS - (now - startedAt));
  const minutes = Math.floor(left / 60000);
  const seconds = Math.floor((left % 60000) / 1000);
  return (
    <span className={left <= 3 * 60000 ? 'ty-s6-late' : undefined} aria-label={`Còn ${minutes} phút`}>
      {minutes}:{String(seconds).padStart(2, '0')}
    </span>
  );
}

function useBoardFit(screen: RefObject<HTMLDivElement | null>): void {
  useLayoutEffect(() => {
    const root = screen.current;
    if (!root) return;
    const fit = () => {
      root.dataset.layout = layoutFor(root.clientHeight - root.clientWidth);
      delete root.dataset.short;
      const style = getComputedStyle(root);
      const width = root.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const height = root.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const gap = parseFloat(style.rowGap) || 0;
      const room = () =>
        Array.from(root.querySelectorAll<HTMLElement>(':scope > [data-chrome]'))
          .filter((el) => el.offsetHeight > 0)
          .reduce((left, el) => left - el.offsetHeight - gap, height - BOARD_FRAME);
      const widest = Math.min(width + BOARD_BLEED, BOARD_MAX);
      let free = room();
      if (free < widest) {
        root.dataset.short = '';
        free = room();
      }
      const size = Math.floor(Math.max(BOARD_MIN, Math.min(widest, free)) / 2) * 2;
      root.style.setProperty('--b', `${size}px`);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(root);
    return () => observer.disconnect();
  }, [screen]);
}

function useCloseOnOutsidePress(onClose: () => void): void {
  useEffect(() => {
    const press = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('.ty-board-menu')) return;
      onClose();
    };
    document.addEventListener('pointerdown', press, true);
    return () => document.removeEventListener('pointerdown', press, true);
  }, [onClose]);
}

function BoardMenu({ onClose }: { onClose: () => void }) {
  useCloseOnOutsidePress(onClose);
  const { speed, spectating, practice, matchBet, spectators, setSpeed, setRulesOpen, exitMatch, forfeitMatch, openSheet } = useTycoon(
    useShallow((s) => ({
      speed: s.speed,
      spectating: s.spectating,
      practice: s.practice,
      matchBet: s.matchBet,
      spectators: s.spectators,
      setSpeed: s.setSpeed,
      setRulesOpen: s.setRulesOpen,
      exitMatch: s.exitMatch,
      forfeitMatch: s.forfeitMatch,
      openSheet: s.openSheet,
    })),
  );
  return (
    <div className="ui-panel ty-popover" role="menu">
      {practice ? null : (
        <p className="ty-popover-info">
          <span className="ty-popover-info-item">
            {matchBet > 0 ? (
              <>
                Cược <KenBadge amount={matchBet} />
              </>
            ) : (
              'Giao lưu'
            )}
          </span>
        </p>
      )}
      {!practice && spectators > 0 ? (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            openSheet({ kind: 'viewers' });
          }}
        >
          <TyIcon name="eye" size={16} /> {spectators} người đang xem
        </button>
      ) : null}
      <div className="ty-popover-row">
        <span>Tốc độ</span>
        <span className="ui-segmented" role="radiogroup" aria-label="Tốc độ hiệu ứng">
          {[1, 2].map((value) => (
            <button key={value} type="button" role="radio" aria-checked={speed === value} onClick={() => setSpeed(value as 1 | 2)}>
              ×{value}
            </button>
          ))}
        </span>
      </div>
      <SpeakerMenuItem />
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          exitMatch();
        }}
      >
        <TyIcon name="exit-door" size={16} /> {spectating ? 'Thôi xem' : 'Về sảnh'}
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          setRulesOpen(true);
        }}
      >
        <TyIcon name="info" size={16} /> Luật chơi
      </button>
      {spectating ? null : (
        <button
          type="button"
          role="menuitem"
          className="ty-popover-danger"
          onClick={() => {
            onClose();
            forfeitMatch();
          }}
        >
          <TyIcon name="flag" size={16} /> Bỏ cuộc
        </button>
      )}
    </div>
  );
}

const skipGesture = { active: false };

function beginBoardGesture(): void {
  const s = useTycoon.getState();
  skipGesture.active = s.replaying;
  if (s.replaying) s.skipReplay();
}

function tapTile(idx: number, byKeyboard: boolean): void {
  const s = useTycoon.getState();
  const me = s.view?.players[s.you];
  if (s.myTurn && skipGesture.active && !byKeyboard) return;
  if (s.myTurn && !s.replaying && !s.movePending && s.view?.phase === 'travel' && me && me.pos !== idx) {
    s.sendMove({ type: 'TRAVEL', tile: idx });
    return;
  }
  s.openSheet({ kind: 'tile', idx });
}

function useAutoUpgrade(): void {
  const { view, you, myTurn, replaying, movePending, sheet, openSheet } = useTycoon(
    useShallow((s) => ({ view: s.view, you: s.you, myTurn: s.myTurn, replaying: s.replaying, movePending: s.movePending, sheet: s.sheet, openSheet: s.openSheet })),
  );
  const handled = useRef('');
  useEffect(() => {
    const me = view?.players[you];
    if (!view || !me || !myTurn || replaying || movePending || me.bankrupt) return;
    const key = `${view.round}:${view.turn}:${me.pos}:${me.doubles}`;
    if (view.phase !== 'manage' || sheet || handled.current === key) return;
    handled.current = key;
    if (canBuild(view, you, me.pos).ok) openSheet({ kind: 'tile', idx: me.pos });
  }, [view, you, myTurn, replaying, movePending, sheet, openSheet]);
}

const AUTO_END_MS = 700;

function useAutoEndTurn(): void {
  const { view, you, myTurn, replaying, movePending, turnExpired, offline, sheet, sendMove, acted } = useTycoon(
    useShallow((s) => ({
      view: s.view,
      you: s.you,
      myTurn: s.myTurn,
      replaying: s.replaying,
      movePending: s.movePending,
      turnExpired: s.turnExpired,
      offline: s.selfDisconnected,
      sheet: s.sheet,
      sendMove: s.sendMove,
      acted: s.actedTurn === turnKey(s.matchId, s.view),
    })),
  );
  const me = view?.players[you];
  const ready = !!view && !!me && myTurn && acted && view.phase === 'manage' && !view.finished && !me.bankrupt && !replaying && !movePending && !turnExpired && !offline && !sheet;
  const moveCount = view?.moveCount ?? -1;
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => sendMove({ type: 'END_TURN' }), AUTO_END_MS);
    return () => clearTimeout(timer);
  }, [ready, moveCount, sendMove]);
}

export function BoardScreen() {
  const state = useTycoon(
    useShallow((s) => ({
      view: s.view,
      you: s.you,
      result: s.result,
      reviewing: s.reviewing,
      sheet: s.sheet,
      soundOn: s.soundOn,
      replaying: s.replaying,
      practice: s.practice,
      spectating: s.spectating,
      viewerChat: s.viewerChat,
      chatUnread: s.chatUnread,
      toggleSound: s.toggleSound,
      openSheet: s.openSheet,
      skipReplay: s.skipReplay,
      selfId: s.players[s.you]?.id ?? '',
    })),
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const round = Math.min(state.view?.round ?? 1, MAX_ROUNDS);
  const browsable = !state.result || state.reviewing;

  useBoardFit(screen);
  useAutoUpgrade();
  useAutoEndTurn();

  useEffect(() => (canvas.current ? attachParticles(canvas.current) : undefined), []);

  useEffect(() => {
    if (state.result) setMenuOpen(false);
  }, [state.result]);

  return (
    <div ref={screen} className="ty-screen ty-board-screen" style={{ '--ty-board-bg': `url(${bgUrl})` } as CSSProperties}>
      <header className="ty-s6-top" data-chrome>
        <img className="ty-s6-logo" src={logoUrl} alt="Cờ Tỷ Phú" draggable={false} />
        <span className={`ui-chip ty-s6-roundchip${round >= MAX_ROUNDS - 2 && !state.result ? ' ty-s6-roundchip-late' : ''}`} aria-label={`Vòng ${round} trên ${MAX_ROUNDS}`}>
          <span id="ty-s6-round">
            {round >= MAX_ROUNDS ? 'Vòng cuối' : `Vòng ${round}/${MAX_ROUNDS}`}
          </span>
          {state.result ? null : (
            <>
              <i className="ty-s6-sep" aria-hidden="true" />
              <GameClock />
            </>
          )}
        </span>
        <UiIconButton icon={state.soundOn ? 'volume-on' : 'volume-off'} label={state.soundOn ? 'Tắt âm' : 'Bật âm'} aria-pressed={state.soundOn} onClick={state.toggleSound} />
        <div className="ty-board-menu">
          <UiIconButton icon="more" label="Thêm tùy chọn" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} />
          {menuOpen ? <BoardMenu onClose={() => setMenuOpen(false)} /> : null}
        </div>
        {state.result ? null : <ConnectionBanner />}
      </header>

      <div className="ty-s6-progress" data-chrome>
        <WinProgress />
      </div>

      <div className="ty-s6-boardwrap" onPointerDownCapture={beginBoardGesture}>
        <Board onTileTap={tapTile}>
          <BoardCenter />
        </Board>
      </div>

      <div data-chrome>
        <PlayerPods />
      </div>

      <div data-chrome>
        <FeedBar onOpen={() => state.openSheet({ kind: 'log' })} />
      </div>

      <div className="ty-s6-controls" data-chrome>
        <div className="ty-s6-dockwrap">
          <ActionDock />
        </div>

        <footer className="ty-s6-foot">
          <UiButton icon="deed" aria-label="Tài sản" onClick={() => state.openSheet({ kind: 'assets', seat: state.you >= 0 ? state.you : (state.view?.turn ?? 0) })}>
            <span className="ty-s6-foot-label">Tài sản</span>
          </UiButton>
          <UiButton icon="history" className="ty-s6-foot-log" aria-label="Diễn biến" onClick={() => state.openSheet({ kind: 'log' })}>
            <span className="ty-s6-foot-label">Diễn biến</span>
          </UiButton>
          {state.practice || state.spectating ? null : <SelfMicButton userId={state.selfId} />}
          {state.practice || state.result || (state.spectating && !state.viewerChat) ? null : (
            <UiIconButton
              icon="chat"
              label={state.chatUnread ? 'Trò chuyện, có tin mới' : 'Trò chuyện'}
              className={state.chatUnread ? 'ty-chat-unread' : undefined}
              onClick={() => state.openSheet({ kind: 'chat' })}
            />
          )}
        </footer>
      </div>

      <canvas ref={canvas} className="ty-s6-fx" aria-hidden="true" />
      <div className="ty-s6-vignette" id="ty-s6-vignette" />
      <div className="ty-s6-banner" id="ty-s6-banner" hidden />
      <img className="ty-s6-bust" id="ty-s6-bust" alt="" hidden />

      {browsable && state.sheet?.kind === 'tile' ? <TileSheet key={state.sheet.idx} idx={state.sheet.idx} /> : null}
      {browsable && state.sheet?.kind === 'assets' ? <AssetsSheet seat={state.sheet.seat} /> : null}
      {browsable && state.sheet?.kind === 'log' ? <LogSheet /> : null}
      {!state.result && state.sheet?.kind === 'chat' ? <ChatSheet /> : null}
      {!state.result && state.sheet?.kind === 'viewers' ? <ViewersSheet /> : null}
      <ReactionBubbles />
      {!state.result ? <BuyModal /> : null}
      {!state.result ? <JailModal /> : null}
      {!state.result ? <DebtModal /> : null}
    </div>
  );
}
