import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BotSetupModal } from './components/BotSetupModal';
import { NoticeModal } from './components/NoticeModal';
import { RulesModal } from './components/RulesModal';
import { BoardScreen } from './screens/BoardScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { LeaderboardScreen } from './screens/LeaderboardScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { ResultScreen } from './screens/ResultScreen';
import { RoomListScreen } from './screens/RoomListScreen';
import { RoomScreen } from './screens/RoomScreen';
import { useTycoon } from './store/useTycoon';

export function App() {
  const { boardMode, matchSeq, inRoom, roomsOpen, leaderboardOpen, historyOpen, rulesOpen, setupOpen, result, toast, notice, noticeId, init, dispose } = useTycoon(
    useShallow((s) => ({
      boardMode: s.boardMode,
      matchSeq: s.matchSeq,
      inRoom: s.room != null,
      roomsOpen: s.roomsOpen,
      leaderboardOpen: s.leaderboardOpen,
      historyOpen: s.historyOpen,
      rulesOpen: s.rulesOpen,
      setupOpen: s.setupOpen,
      result: s.result,
      toast: s.toast,
      notice: s.notice,
      noticeId: s.noticeId,
      init: s.init,
      dispose: s.dispose,
    })),
  );

  useEffect(() => {
    init();
    return dispose;
  }, [dispose, init]);

  return (
    <div className={boardMode === 'playing' ? 'ty-app ty-app-board' : roomsOpen ? 'ty-app ty-app-rooms' : 'ty-app'}>
      {boardMode === 'playing' ? <BoardScreen key={`board-${matchSeq}`} /> : inRoom ? <RoomScreen /> : roomsOpen ? <RoomListScreen /> : leaderboardOpen ? <LeaderboardScreen /> : historyOpen ? <HistoryScreen /> : <LobbyScreen />}
      {setupOpen ? <BotSetupModal /> : null}
      {rulesOpen ? <RulesModal /> : null}
      {result ? <ResultScreen /> : null}
      {notice ? <NoticeModal key={`notice-${noticeId}`} notice={notice} /> : null}
      {toast ? (
        <div className="ty-toast" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
