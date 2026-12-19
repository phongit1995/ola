import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { reducedMotion, scaled } from '../fx/runtime';
import { worthOf } from '../logic/rules-hint';
import kenUrl from '../assets/lobby/ken.png';
import { awayOpponents } from '../helpers/awaySeats';
import { formatDelta, formatKen, formatMoney } from '../helpers/format';
import { BOT_LEVEL_LABEL, outLabel, seatColor, SEAT_INKS, SEAT_PILLS, SEAT_SHAPES, SEAT_TINTS } from '../helpers/player';
import { useTycoon } from '../store/useTycoon';
import { TyIcon } from './TyIcon';
import { PeerVoiceBadge, SelfVoiceBadge } from './VoiceControls';
import { pawnArt } from './art';

const COUNT_MS = 520;
const BIG_FLOAT = 500;

function PodCash({ value }: { value: number }) {
  const [initial] = useState(value);
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  useEffect(() => {
    const el = ref.current;
    if (!el || shown.current === value) return;
    if (reducedMotion()) {
      shown.current = value;
      el.textContent = formatMoney(value);
      return;
    }
    const from = shown.current;
    const startedAt = performance.now();
    const duration = scaled(COUNT_MS);
    el.className = value < from ? 'ty-s6-cash-down' : 'ty-s6-cash-up';
    let frame = requestAnimationFrame(function step(now) {
      const progress = Math.min(1, (now - startedAt) / duration);
      shown.current = Math.round(from + (value - from) * (1 - (1 - progress) ** 3));
      el.textContent = formatMoney(shown.current);
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      } else {
        el.className = '';
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span ref={ref}>{formatMoney(initial)}</span>;
}

export function PlayerPods() {
  const { players, view, cash, you, moneyFloats, matchBet, betFloat, result, openSheet, awaySeats } = useTycoon(
    useShallow((s) => ({
      players: s.players,
      view: s.view,
      cash: s.cash,
      you: s.you,
      moneyFloats: s.moneyFloats,
      matchBet: s.matchBet,
      betFloat: s.betFloat,
      result: s.result,
      openSheet: s.openSheet,
      awaySeats: s.awaySeats,
    })),
  );
  if (!view) return null;
  const awaySet = new Set(awayOpponents(awaySeats, view.players, you).map((item) => item.seat));
  return (
    <div className="ty-s6-pods" data-count={players.length} style={{ '--pods': players.length } as CSSProperties}>
      {players.map((info, seat) => {
        const player = view.players[seat];
        if (!player) return null;
        const name = seat === you ? 'Bạn' : info.name;
        const money = cash[seat] ?? player.cash;
        const owned = view.tiles.filter((tile) => tile.owner === seat).length;
        const level = info.bot && info.level ? BOT_LEVEL_LABEL[info.level] : null;
        const out = player.bankrupt ? outLabel(player) : null;
        const away = awaySet.has(seat);
        return (
          <div key={info.id} className="ty-s6-podwrap">
            <button
              type="button"
              className={['ty-s6-pod', view.turn === seat && !result ? 'ty-s6-pod-active' : '', player.bankrupt ? 'ty-s6-pod-out' : '', seat === you ? 'ty-s6-pod-me' : ''].join(' ')}
              data-pod={seat}
              style={{ '--seat': seatColor(seat), '--soft': SEAT_TINTS[seat], '--pill': SEAT_PILLS[seat], '--pill-ink': SEAT_INKS[seat] } as CSSProperties}
              onClick={() => openSheet({ kind: 'assets', seat })}
              aria-label={`${name}${level ? `, máy mức ${level}` : ''}, tiền mặt ${formatMoney(money)}, ${owned} ô, tổng tài sản ${formatMoney(worthOf(view, seat))}${out ? `, ${out.toLowerCase()}` : ''}${away ? ', đang mất kết nối' : ''}`}
            >
              <span className="ty-s6-av">
                <img src={info.avatar} alt="" draggable={false} />
                <img className="ty-s6-av-pawn" src={pawnArt(seat)} alt="" draggable={false} />
              </span>
              <span className="ty-s6-pod-copy">
                <b className="ty-s6-pod-name">
                  <span>{name}</span>
                  {level ? <span className="ty-bot-tag">{level}</span> : null}
                </b>
                <span className="ty-s6-cash">
                  <span className="ty-s6-cash-num">
                    {out ?? <PodCash value={money} />}
                    {player.bankrupt ? null : <i className="ui-coin ty-s6-cash-coin" aria-hidden="true" />}
                    {betFloat > 0 && matchBet > 0 ? (
                      <span key={betFloat} className="ty-s6-float ty-s6-float-neg ty-s6-float-ken" aria-hidden="true">
                        −{formatKen(matchBet)}
                        <img src={kenUrl} alt="" draggable={false} />
                      </span>
                    ) : null}
                    {moneyFloats
                      .filter((float) => float.seat === seat)
                      .slice(-1)
                      .map((float) => (
                        <span key={float.seq} className={`ty-s6-float ${float.amount < 0 ? 'ty-s6-float-neg' : ''} ${Math.abs(float.amount) >= BIG_FLOAT ? 'ty-s6-float-big' : ''}`}>
                          {formatDelta(float.amount)}
                        </span>
                      ))}
                  </span>
                </span>
              </span>
              <span className="ty-s6-pod-tags">
                {player.bankrupt ? null : (
                  <span className="ty-s6-pod-tag ty-s6-pod-tag-owned">
                    <i className={`ty-seat-shape ty-seat-shape-${SEAT_SHAPES[seat]}`} />
                    {owned}
                  </span>
                )}
                {away ? (
                  <span className="ty-s6-pod-tag ty-s6-pod-tag-away">
                    <TyIcon name="wifi-off" size={10} />
                  </span>
                ) : null}
                {player.inJail && !player.bankrupt ? (
                  <span className="ty-s6-pod-tag ty-s6-pod-tag-jail">
                    <TyIcon name="jail-bars" size={10} />
                  </span>
                ) : null}
                {player.jailCards.length > 0 && !player.bankrupt ? (
                  <span className="ty-s6-pod-tag">
                    <TyIcon name="key" size={10} />
                  </span>
                ) : null}
              </span>
              <svg className="ty-s6-crack" data-crack viewBox="0 0 100 60" aria-hidden="true">
                <path d="M58 0 46 18l12 8-14 14 8 20M46 18 26 22M44 40 20 50" />
              </svg>
            </button>
            {info.bot ? null : seat === you ? <SelfVoiceBadge userId={info.id} /> : <PeerVoiceBadge userId={info.id} name={info.name} />}
          </div>
        );
      })}
    </div>
  );
}
