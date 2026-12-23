import { useShallow } from 'zustand/react/shallow';
import { avatarIconUrl } from '../helpers/player';
import { useTycoon } from '../store/useTycoon';
import { BottomSheet } from './BottomSheet';
import { UiAvatar, UiButton } from './Ui';

export function ViewersSheet() {
  const { viewerList, meId, owner, closeSheet, kickViewer } = useTycoon(
    useShallow((s) => ({
      viewerList: s.viewerList,
      meId: s.spectating ? s.profile?.id : s.players[s.you]?.id,
      owner: !s.spectating && Boolean(s.matchOwnerId) && s.matchOwnerId === s.players[s.you]?.id,
      closeSheet: s.closeSheet,
      kickViewer: s.kickViewer,
    })),
  );

  return (
    <BottomSheet title="Người đang xem" onClose={closeSheet}>
      <h2 className="ui-title ty-sheet-head">Người xem · {viewerList.length}</h2>
      <ul className="ty-viewers">
        {viewerList.map((viewer) => (
          <li key={viewer.id} className="ty-viewer">
            <UiAvatar src={avatarIconUrl(viewer.vipType)} size={36} />
            <b className="ty-viewer-name">
              @{viewer.name}
              {viewer.id === meId ? <small> (bạn)</small> : null}
            </b>
            {owner ? (
              <UiButton size="sm" aria-label={`Mời @${viewer.name} ra khỏi ván`} onClick={() => kickViewer(viewer.id, viewer.name)}>
                Mời ra
              </UiButton>
            ) : null}
          </li>
        ))}
      </ul>
    </BottomSheet>
  );
}
