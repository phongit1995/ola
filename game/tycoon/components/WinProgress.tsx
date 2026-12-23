import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BOARD } from '../logic/board';
import { WIN_GROUPS } from '../logic/constants';
import { winProgress, winThreats, type WinThreat } from '../logic/rules-hint';
import { placeName } from '../helpers/tiles';
import { useTycoon } from '../store/useTycoon';
import { TyIcon } from './TyIcon';

const AIRPORT_COUNT = BOARD.filter((tile) => tile.kind === 'station').length;

function closestThreat(threats: WinThreat[], you: number, shown: number): { seat: number; names: string } | null {
  const first = threats.find((threat) => threat.seat !== you) ?? threats[0];
  if (!first) return null;
  const names = [...new Set(threats.filter((threat) => threat.seat === first.seat).map((threat) => placeName(threat.tile)))];
  const rest = names.length - shown;
  return { seat: first.seat, names: rest > 0 ? `${names.slice(0, shown).join(', ')} hoặc ${rest} ô khác` : names.join(' hoặc ') };
}

export function WinProgress({ className = '' }: { className?: string }) {
  const { tiles, view, players, you, spectating } = useTycoon(useShallow((s) => ({ tiles: s.tiles, view: s.view, players: s.players, you: s.you, spectating: s.spectating })));
  const threats = useMemo(() => (view && !view.finished ? winThreats(tiles, view.players) : []), [tiles, view]);
  if (!view) return null;
  const following = spectating || Boolean(view.players[you]?.bankrupt);
  const nameOf = (seat: number) => (seat === you && !spectating ? 'Bạn' : players[seat]?.name ?? '?');
  const threat = closestThreat(threats, following ? -1 : you, className ? 1 : 2);
  if (threat) {
    const mine = threat.seat === you && !following;
    return (
      <p key={`${threat.seat}:${threat.names}`} className={`ty-win-bar ty-win-bar-threat ${mine ? 'ty-win-bar-mine' : ''} ${className}`}>
        <TyIcon name={mine ? 'flag' : 'warning'} size={16} />
        <span>
          <b>{nameOf(threat.seat)}</b> <span className="ty-win-bar-more">chỉ </span>thiếu <b>{threat.names}</b> <span className="ty-win-bar-more">là thắng</span>
        </span>
      </p>
    );
  }
  const seat = following ? view.turn : you;
  const progress = winProgress(tiles, seat);
  const parts = [
    { label: 'Nhóm', have: progress.groups, need: WIN_GROUPS },
    { label: 'Cạnh', have: progress.line.have, need: progress.line.need },
    { label: 'Sân bay', have: progress.airports, need: AIRPORT_COUNT },
  ];
  return (
    <dl className={`ty-win-bar ${className}`} aria-label={`${nameOf(seat)} cần đủ một trong ba mục để thắng ngay`}>
      {parts.map((part) => (
        <div key={part.label}>
          <dt>{part.label}</dt>
          <dd>
            {part.have}/{part.need}
          </dd>
        </div>
      ))}
    </dl>
  );
}
