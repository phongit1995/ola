import { useEffect, useId, useState, type CSSProperties } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { pawnArt } from '../components/art';
import { groupColor } from '../components/DeedParts';
import { TyIcon } from '../components/TyIcon';
import { KenBadge, UiAvatar, UiButton } from '../components/Ui';
import { useDialogFocus } from '../components/useDialogFocus';
import { formatMoney } from '../helpers/format';
import { BOT_LEVEL_LABEL, outLabel, resultTitle, SEAT_SOFT_COLORS, seatColor } from '../helpers/player';
import { shortName } from '../helpers/tiles';
import { useTycoon, type RankRow } from '../store/useTycoon';

const REVEAL_MS = 350;
const PODIUM_ORDER = [1, 0, 2];

export function ResultScreen() {
  const { result, reviewing, you, players, closeResult, playAgain, setReviewing } = useTycoon(
    useShallow((s) => ({ result: s.result, reviewing: s.reviewing, you: s.you, players: s.players, closeResult: s.closeResult, playAgain: s.playAgain, setReviewing: s.setReviewing })),
  );
  const [pending, setPending] = useState(true);
  const titleId = useId();
  const reasonId = useId();
  const resultRef = useDialogFocus<HTMLDivElement>({
    enabled: !!result && !reviewing,
    initialFocusDelayMs: REVEAL_MS + 25,
    onEscape: () => {
      if (!pending) closeResult();
    },
  });

  useEffect(() => {
    setPending(true);
    const timer = setTimeout(() => setPending(false), REVEAL_MS);
    return () => clearTimeout(timer);
  }, [result?.matchId]);

  if (!result || reviewing) return null;
  const winner = result.rows[0];
  const mine = result.rows.find((row) => row.seat === you);
  const title = result.aborted ? 'Ván bị huỷ' : result.spectator ? `@${winner?.name ?? '?'} thắng` : resultTitle(result.myPlace, result.eliminated ? 'Bị loại' : mine ? outLabel(mine) : null);
  const nameOf = (row: RankRow) => (row.seat === you ? 'Bạn' : row.name);
  const levelOf = (row: RankRow) => {
    const level = players[row.seat]?.level;
    return players[row.seat]?.bot && level ? <span className="ty-bot-tag">{BOT_LEVEL_LABEL[level]}</span> : null;
  };
  const worthText = (row: RankRow) => outLabel(row) ?? formatMoney(row.worth);
  const podium = PODIUM_ORDER.map((i) => result.rows[i]).filter(Boolean);
  const rest = result.rows.slice(3);
  const winTiles = result.winTiles ?? [];
  return (
    <div className="ui-modal-layer ty-result-layer">
      <div className="ui-scrim" aria-hidden="true" />
      <div ref={resultRef} className={`ui-panel ui-modal ty-result ty-result-place-${result.myPlace}${mine && outLabel(mine) && !result.spectator ? ' ty-result-out' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={reasonId} tabIndex={-1}>
        <div className="ty-result-hero">
          <span className="ui-kicker">Kết quả ván chơi</span>
          <h2 className="ty-result-title" id={titleId}>
            {title}
          </h2>
          <div className="ty-result-why" id={reasonId}>
            <b className="ty-result-reason">{result.reasonText}</b>
            {winTiles.length > 0 ? (
              <span className="ty-result-tiles">
                {winTiles.map((idx) => (
                  <span key={idx} style={{ '--grp': groupColor(idx) } as CSSProperties}>
                    {shortName(idx)}
                  </span>
                ))}
              </span>
            ) : null}
            {result.detail ? <span className="ty-result-detail">{result.detail}</span> : null}
          </div>
          {result.kenDelta != null || result.exp != null ? (
            <p className="ty-result-gain">
              {result.kenDelta != null ? <KenBadge amount={result.kenDelta} signed className={`ui-chip ${result.kenDelta >= 0 ? 'ty-result-ken-up' : 'ty-result-ken-down'}`} /> : null}
              {result.exp != null ? <span className="ui-chip">+{result.exp} EXP</span> : null}
            </p>
          ) : null}
        </div>
        <ol className="ty-podium" aria-label="Bảng xếp hạng">
          {podium.map((row) => (
            <li
              key={row.seat}
              className={`ty-podium-col ty-podium-${row.place} ${row.seat === you ? 'ty-podium-mine' : ''} ${outLabel(row) ? 'ty-podium-bankrupt' : ''}`}
              style={{ '--seat': seatColor(row.seat), '--seat-soft': SEAT_SOFT_COLORS[row.seat] } as CSSProperties}
            >
              <img className="ty-podium-pawn " src={pawnArt(row.seat)} alt="" draggable={false} />
              <span className="ty-podium-name">
                <UiAvatar src={players[row.seat]?.avatar} size={18} ring={seatColor(row.seat)} />
                <span className="ty-result-who">{nameOf(row)}</span>
                {levelOf(row)}
              </span>
              <span className="ty-podium-worth">{worthText(row)}</span>
              {row.kenDelta != null ? <KenBadge amount={row.kenDelta} signed className={`ty-row-ken ${row.kenDelta >= 0 ? 'ty-row-ken-up' : 'ty-row-ken-down'}`} /> : null}
              <span className="ty-podium-block">
                <b>{row.place}</b>
              </span>
            </li>
          ))}
        </ol>
        {rest.length > 0 ? (
          <ol className="ty-result-rows" start={4}>
            {rest.map((row) => (
              <li key={row.seat} className={`ty-result-row ${row.seat === you ? 'ty-result-row-mine' : ''}`} style={{ '--seat': seatColor(row.seat) } as CSSProperties}>
                <span className="ty-rank">{row.place}</span>
                <UiAvatar src={players[row.seat]?.avatar} size={22} ring={seatColor(row.seat)} />
                <span className="ty-result-name">
                  <span className="ty-result-who">{nameOf(row)}</span>
                  {levelOf(row)}
                </span>
                <span className="ty-result-worth">{worthText(row)}</span>
                {row.kenDelta != null ? <KenBadge amount={row.kenDelta} signed className={`ty-row-ken ${row.kenDelta >= 0 ? 'ty-row-ken-up' : 'ty-row-ken-down'}`} /> : null}
              </li>
            ))}
          </ol>
        ) : null}
        <button type="button" className="ty-result-review" disabled={pending} onClick={() => setReviewing(true)}>
          <TyIcon name="eye" size={16} /> Xem lại bàn
        </button>
        <div className="ui-actions">
          <UiButton tone={result.spectator ? 'gold' : undefined} disabled={pending} onClick={closeResult}>
            {result.spectator ? 'Về danh sách bàn' : 'Về sảnh'}
          </UiButton>
          {result.spectator ? null : (
            <UiButton tone="gold" disabled={pending} aria-busy={pending} onClick={playAgain} data-dialog-initial-focus>
              Chơi lại
            </UiButton>
          )}
        </div>
      </div>
    </div>
  );
}
