import { useEffect, useState } from 'react';
import { ARCADE_BRIDGE_EVENT } from '@ola/shared/constants';
import type { ArcadeKenUpdatedData } from '@ola/shared/types';
import { bridge } from '../src/sdk';
import wifiOffIcon from './assets/icons/ic-wifi-off.svg';
import { preloadCardAssets } from './assets';
import { BrandMark } from './components/BrandMark';
import { ConfirmModal } from './components/ConfirmModal';
import { atName } from './helpers/name';
import { LobbyScreen } from './screens/lobby/LobbyScreen';
import { HistoryScreen } from './screens/records/HistoryScreen';
import { LeaderboardScreen } from './screens/records/LeaderboardScreen';
import { RoomScreen } from './screens/room/RoomScreen';
import { TableScreen } from './screens/table/TableScreen';
import { ResultScreen } from './screens/result/ResultScreen';
import { useThirteen } from './store/useThirteen';
import { usePortraitLock } from './usePortraitLock';

export function App() {
  const [assetsReady, setAssetsReady] = useState(false);
  const phase = useThirteen((s) => s.phase);
  const result = useThirteen((s) => s.result);
  const notice = useThirteen((s) => s.notice);
  const toast = useThirteen((s) => s.toast);
  const confirmExit = useThirteen((s) => s.confirmExit);
  const viewerKick = useThirteen((s) => (s.viewerKick && s.viewerKick.matchId === s.matchId && s.phase === 'table' && !s.result ? s.viewerKick : null));
  const cancelViewerKick = useThirteen((s) => s.cancelViewerKick);
  const confirmViewerKick = useThirteen((s) => s.confirmViewerKick);
  const overlay = useThirteen((s) => (s.phase === 'lobby' ? s.overlay : null));
  const practice = useThirteen((s) => s.practice != null);
  const reconnecting = useThirteen((s) => s.offline && s.practice == null && (s.phase === 'lobby' || s.phase === 'room'));
  const dismissNotice = useThirteen((s) => s.dismissNotice);
  const cancelExit = useThirteen((s) => s.cancelExit);
  const confirmExitNow = useThirteen((s) => s.confirmExitNow);
  const init = useThirteen((s) => s.init);
  const dispose = useThirteen((s) => s.dispose);
  const rotation = usePortraitLock();

  useEffect(() => {
    const stopKenSync = bridge.onHost(ARCADE_BRIDGE_EVENT.KenUpdated, (data) => {
      const ken = (data as Partial<ArcadeKenUpdatedData> | undefined)?.ken;
      const user = useThirteen.getState().user;
      if (typeof ken === 'number' && user) useThirteen.setState({ user: { ...user, ken } });
    });
    bridge.ready();
    init();
    let cancelled = false;
    void preloadCardAssets().then(() => {
      if (!cancelled) setAssetsReady(true);
    });
    return () => {
      cancelled = true;
      stopKenSync();
      dispose();
    };
  }, [dispose, init]);

  return (
    <div id="tl-app" data-rotate={rotation || undefined}>
      {phase === 'connecting' && (
        <div className="tl-loading" role="status" aria-live="polite" aria-label="Đang kết nối">
          <div className="tl-loading-mat" aria-hidden="true" />
          <div className="tl-loading-content">
            <BrandMark className="tl-loading-logo" />
            <span className="tl-loading-sub">Đang kết nối...</span>
            <span className="tl-loading-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </div>
        </div>
      )}
      {phase === 'lobby' && <LobbyScreen assetsReady={assetsReady} />}
      {overlay === 'history' && <HistoryScreen />}
      {overlay === 'leaderboard' && <LeaderboardScreen />}
      {phase === 'room' && <RoomScreen />}
      {phase === 'table' && <TableScreen />}
      {result && <ResultScreen />}
      {toast && <div className="tl-toast">{toast}</div>}
      {reconnecting && (
        <div className="tl-reconnecting" role="status" aria-live="polite">
          <img src={wifiOffIcon} alt="" />
          <span>Mất kết nối, đang kết nối lại...</span>
        </div>
      )}
      {confirmExit && (
        <ConfirmModal
          title={phase === 'table' && practice ? 'Rời ván tập?' : 'Rời ván đấu?'}
          text={
            phase === 'table' && practice
              ? 'Ván tập không tính điểm. Bạn muốn về sảnh?'
              : phase === 'table' && !result
                ? 'Rời ngay bây giờ bạn sẽ bị xử thua ván này. Vẫn muốn rời?'
                : 'Bạn muốn thoát trò chơi?'
          }
          confirmLabel="Rời ván"
          cancelLabel="Ở lại"
          onConfirm={confirmExitNow}
          onCancel={cancelExit}
          style02
        />
      )}
      {viewerKick && (
        <ConfirmModal
          title="Mời người xem ra?"
          text={`${atName(viewerKick.name)} sẽ không xem tiếp được ván này.`}
          confirmLabel="Mời ra"
          cancelLabel="Thôi"
          onConfirm={confirmViewerKick}
          onCancel={cancelViewerKick}
          style02
        />
      )}
      {notice && (
        <ConfirmModal
          title="Thông báo"
          text={notice}
          confirmLabel="Đã hiểu"
          cancelLabel={null}
          onConfirm={dismissNotice}
          onCancel={dismissNotice}
          style02
        />
      )}
    </div>
  );
}
