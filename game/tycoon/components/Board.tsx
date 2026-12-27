import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BOARD } from '../logic/board';
import { winThreats, type WinThreat } from '../logic/rules-hint';
import { BOARD_SIZE, FESTIVAL_MULTIPLIER, GO_SALARY, SIDE_TILES, TAX_RATE } from '../logic/constants';
import { tileRect, type Side } from '../helpers/boardGeometry';
import { cornerShift, crowdedTiles, pawnLayout } from '../helpers/pawnLayout';
import { seatColor, SEAT_INKS, SEAT_PILLS, SEAT_SHAPES, SEAT_TINTS } from '../helpers/player';
import { levelLabel, placeName, rentLabel, shortName } from '../helpers/tiles';
import { useTycoon } from '../store/useTycoon';
import { houseArt, PIXEL_ART } from './art';
import { groupColor } from './DeedParts';
import { TileMark, type TileMarkName } from './TileMark';
import { Token } from './Token';
import { TILE_ART } from './tileArt';

const SIDE_CLASS: Record<Side, string> = { left: 'l', top: 't', right: 'r', bottom: 'b', corner: 'c' };
const LONG_NAME = 9;
const LONG_PRICE = 5;
const MARK_BY_KIND: Partial<Record<string, TileMarkName>> = { chance: 'chance', chest: 'chest', tax: 'tax', go: 'go' };

function caption(idx: number): string {
  const tile = BOARD[idx];
  switch (tile.kind) {
    case 'go':
      return `+${GO_SALARY}`;
    case 'jail':
      return 'Thăm tù';
    case 'festival':
      return `Thuê ×${FESTIVAL_MULTIPLIER}`;
    case 'travel':
      return 'Bay';
    case 'tax':
      return `−${TAX_RATE * 100}%`;
    default:
      return tile.price ? String(tile.price) : '';
  }
}

export function Board({ onTileTap, children }: { onTileTap: (idx: number, byKeyboard: boolean) => void; children?: ReactNode }) {
  const { tiles, positions, players, view, you, myTurn, replaying, movePending, barsOn, winFx, matchSeq, warnWin } = useTycoon(
    useShallow((s) => ({
      tiles: s.tiles,
      positions: s.positions,
      players: s.players,
      view: s.view,
      you: s.you,
      myTurn: s.myTurn,
      replaying: s.replaying,
      movePending: s.movePending,
      barsOn: s.barsOn,
      winFx: s.winFx,
      matchSeq: s.matchSeq,
      warnWin: s.warnWin,
    })),
  );
  const threats = useMemo(() => (view && !view.finished ? winThreats(tiles, view.players) : []), [tiles, view]);
  useWinWarnings(threats, matchSeq, you, players, warnWin);
  const threatBy = new Map<number, number>();
  threats.forEach((t) => {
    if (!threatBy.has(t.tile) || threatBy.get(t.tile) === you) threatBy.set(t.tile, t.seat);
  });
  const turn = view?.turn ?? -1;
  const festival = view?.festival ?? -1;
  const idle = !replaying && !movePending;
  const choosingFestival = idle && myTurn && view?.phase === 'festival';
  const choosingTravel = idle && myTurn && view?.phase === 'travel';
  const bankrupt = positions.map((_, seat) => Boolean(view?.players[seat]?.bankrupt));
  const tilesOf = positions.map((pos) => ((pos % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE);
  const spots = pawnLayout(tilesOf, bankrupt, turn);
  const crowded = crowdedTiles(tilesOf, bankrupt);

  return (
    <div className="ty-s6-board" id="ty-s6-board" role="group" aria-label="Bàn cờ tỷ phú">
      <div className="ty-s6-grid" id="ty-s6-grid">
        {BOARD.map((tile) => {
          const rect = tileRect(tile.idx);
          const state = tiles[tile.idx];
          const owner = state?.owner ?? -1;
          const houses = state?.houses ?? 0;
          const property = tile.kind === 'street' || tile.kind === 'station';
          const owned = owner >= 0 && property;
          const corner = rect.side === 'corner';
          const art = property ? undefined : TILE_ART[tile.idx];
          const mark = MARK_BY_KIND[tile.kind];
          const text = owned ? rentLabel(tiles, tile.idx, festival) : caption(tile.idx);
          const pickable = (choosingFestival && tile.kind === 'street' && owner === you) || (choosingTravel && tile.idx !== view?.players[you]?.pos);
          const dim = (choosingFestival || choosingTravel) && !pickable;
          const house = houseArt(houses);
          const winning = winFx?.tiles.includes(tile.idx) ?? false;
          const threat = threatBy.get(tile.idx);
          const label = `${tile.name}${owned ? `, của ${owner === you ? 'bạn' : players[owner]?.name ?? ''}, thuê ${text} tr` : tile.price ? `, giá ${tile.price} tr` : ''}${houses > 0 ? `, ${levelLabel(houses)}` : ''}${festival === tile.idx ? `, đang có Lễ hội, thuê ×${FESTIVAL_MULTIPLIER}` : ''}${threat != null ? `, ${threat === you ? 'bạn' : players[threat]?.name ?? ''} lấy ô này là thắng` : ''}`;
          const style = {
            left: `${rect.x}%`,
            top: `${rect.y}%`,
            width: `${rect.w}%`,
            height: `${rect.h}%`,
            '--shift': cornerShift(tile.idx),
            ...(property ? { '--grp': groupColor(tile.idx) } : {}),
            ...(owned ? { '--own': SEAT_TINTS[owner], '--owner': seatColor(owner), '--owner-ink': SEAT_INKS[owner], '--owner-pill': SEAT_PILLS[owner] } : {}),
            ...(winning ? { '--threat': seatColor(winFx?.seat ?? 0) } : threat != null ? { '--threat': seatColor(threat) } : {}),
          } as CSSProperties;
          return (
            <button
              key={tile.idx}
              type="button"
              className={[
                'ty-s6-tile',
                `ty-s6-side-${SIDE_CLASS[rect.side]}`,
                `ty-s6-kind-${tile.kind}`,
                property ? 'ty-s6-deed' : '',
                owned ? 'ty-s6-owned' : '',
                houses > 0 && crowded.has(tile.idx) ? 'ty-s6-crowded' : '',
                dim ? 'ty-s6-dim' : '',
                pickable ? 'ty-s6-pick' : '',
                festival === tile.idx ? 'ty-s6-festive' : '',
                winning ? 'ty-s6-win' : threat != null ? 'ty-s6-threat' : '',
              ].join(' ')}
              style={style}
              data-tile={tile.idx}
              onClick={(event) => onTileTap(tile.idx, event.detail === 0)}
              aria-label={label}
            >
              <span className="ty-s6-tile-body">
                <b className="ty-s6-tile-name" data-long={!corner && shortName(tile.idx).length >= LONG_NAME ? '' : undefined}>
                  {corner ? tile.name : shortName(tile.idx)}
                </b>
                {art ? <span className={`ty-s6-art ${tile.kind === 'travel' ? 'ty-s6-art-contain' : ''}`} data-fig style={{ backgroundImage: `url(${art})` }} /> : null}
                {!art && mark ? (
                  <span className="ty-s6-glyph" data-fig>
                    <TileMark name={mark} />
                  </span>
                ) : null}
                {text ? (
                  <span className="ty-s6-price" data-owner-dot={owned ? '' : undefined} data-long={text.length >= LONG_PRICE ? '' : undefined}>
                    {owned ? <i className={`ty-seat-shape ty-seat-shape-${SEAT_SHAPES[owner]}`} /> : null}
                    {text}
                  </span>
                ) : null}
              </span>
              <span className="ty-s6-houses" data-houses data-level={houses > 0 ? houses : undefined}>
                {house ? <img src={house} alt="" draggable={false} /> : null}
              </span>
              {festival === tile.idx ? <img className="ty-s6-fest ui-sprite" src={PIXEL_ART.lantern} alt="" draggable={false} /> : null}
              <span className="ty-s6-trail" data-trail />
              {tile.kind === 'jail' ? (
                <span className={`ty-s6-bars ${barsOn ? 'ty-s6-bars-on' : ''}`} id="ty-s6-bars">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
              ) : null}
            </button>
          );
        })}
        {positions.map((pos, seat) => {
          const spot = spots[seat];
          if (!spot) return null;
          const active = turn === seat && idle && !view?.finished;
          return <Token key={seat} seat={seat} tile={pos} corner={tilesOf[seat] % SIDE_TILES === 0} x={spot.x} y={spot.y} z={spot.z} scale={spot.scale} toward={spot.toward} active={active} offer={active && view?.phase === 'decide'} />;
        })}
      </div>
      {children}
      <div className="ty-s6-annclip">
        <div className="ty-s6-announce" id="ty-s6-announce" role="status" hidden />
      </div>
    </div>
  );
}

const THREAT_LABEL: Record<WinThreat['kind'], string> = { groups: '3 nhóm màu', line: 'trọn một cạnh bàn', airports: '4 sân bay' };

function threatKey(t: WinThreat): string {
  return `${t.seat}:${t.kind}:${t.tile}`;
}

function useWinWarnings(threats: WinThreat[], matchSeq: number, you: number, players: { name: string }[], warnWin: (text: string, feed: string, seat: number) => void): void {
  const seen = useRef({ match: -1, keys: new Set<string>() });
  useEffect(() => {
    if (seen.current.match !== matchSeq) seen.current = { match: matchSeq, keys: new Set() };
    const fresh = threats.filter((t) => !seen.current.keys.has(threatKey(t)));
    seen.current.keys = new Set(threats.map(threatKey));
    const byGoal = new Map<string, WinThreat[]>();
    fresh.forEach((t) => byGoal.set(`${t.seat}:${t.kind}`, [...(byGoal.get(`${t.seat}:${t.kind}`) ?? []), t]));
    byGoal.forEach((list) => {
      const { seat, kind } = list[0];
      const names = [...new Set(list.map((t) => placeName(t.tile)))];
      const who = seat === you ? 'Bạn' : players[seat]?.name ?? '?';
      warnWin(`${who} chỉ còn thiếu ${names.join(' hoặc ')} là thắng (${THREAT_LABEL[kind]})!`, `${who} sắp đủ ${THREAT_LABEL[kind]}`, seat);
    });
  }, [threats, matchSeq, you, players, warnWin]);
}
