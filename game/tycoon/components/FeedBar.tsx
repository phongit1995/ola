import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { formatDelta } from '../helpers/format';
import { logLineText, useTycoon, type FeedLine } from '../store/useTycoon';
import { TyIcon } from './TyIcon';

const ONE_LINE_CHARS = 34;

export function FeedBar({ onOpen }: { onOpen: () => void }) {
  const { feed, lastLog, players, matchSeq } = useTycoon(useShallow((s) => ({ feed: s.feed, lastLog: s.log[s.log.length - 1], players: s.players, matchSeq: s.matchSeq })));
  const [lines, setLines] = useState<FeedLine[]>([]);
  const [seenMatch, setSeenMatch] = useState(matchSeq);
  const [seenFeed, setSeenFeed] = useState<FeedLine | null>(null);
  if (seenMatch !== matchSeq) {
    setSeenMatch(matchSeq);
    setLines([]);
  }
  if (feed !== seenFeed) {
    setSeenFeed(feed);
    if (feed && !lines.some((line) => line.seq === feed.seq)) setLines([...lines, feed].slice(-2));
  }
  const latest = lines[lines.length - 1];
  const previous = lines.length > 1 && latest.text.length <= ONE_LINE_CHARS ? lines[0] : null;
  const avatar = latest && latest.seat >= 0 ? players[latest.seat]?.avatar : undefined;
  return (
    <button type="button" className="ty-feed" onClick={onOpen}>
      {avatar ? <img src={avatar} alt="" draggable={false} /> : null}
      <span className="ty-feed-copy">
        {previous ? <small aria-hidden="true">{previous.text}</small> : null}
        <span key={latest?.seq} className="ty-feed-text" aria-live="polite">
          {latest?.text ?? (lastLog ? logLineText(lastLog) : 'Ván đang diễn ra')}
        </span>
      </span>
      {latest?.money ? <b className={`ty-feed-money ${latest.money < 0 ? 'ty-feed-money-down' : 'ty-feed-money-up'}`}>{formatDelta(latest.money)}</b> : null}
      <TyIcon name="history" size={18} className="ty-feed-more" />
      <span className="ty-visually-hidden">Xem toàn bộ diễn biến</span>
    </button>
  );
}
