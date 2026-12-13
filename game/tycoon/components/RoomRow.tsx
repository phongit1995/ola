import kenUrl from '../assets/lobby/ken.png';
import { formatKen, formatKenShort } from '../helpers/format';
import { avatarIconUrl } from '../helpers/player';
import { roomAction, roomSeatsLabel, type TycoonRoom } from '../helpers/room';
import { RoomIcon } from './RoomIcon';
import { MicIcon } from '../../src/ui/VoiceIcons';

interface RoomRowProps {
  room: TycoonRoom;
  pendingId: string | null;
  onJoin: (room: TycoonRoom) => void;
  onWatch: (room: TycoonRoom) => void;
}

export function RoomRow({ room, pendingId, onJoin, onWatch }: RoomRowProps) {
  const action = roomAction(room);
  const busy = pendingId === room.id;
  const blocked = pendingId != null && !busy;
  const owner = `@${room.owner}`;

  return (
    <li className={action === 'full' ? 'ty-room-row ty-room-row-full' : 'ty-room-row'}>
      <span className="ty-room-owner">
        <img className="ty-room-avatar" src={avatarIconUrl(room.ownerVipType)} alt="" draggable={false} />
        <span className="ty-room-name">{owner}</span>
        {room.voice ? (
          <>
            <MicIcon className="ty-room-voice" />
            <span className="ty-visually-hidden">, có voice chat</span>
          </>
        ) : null}
        {room.locked ? (
          <>
            <RoomIcon name="lock-gold" className="ty-room-lock" />
            <span className="ty-visually-hidden">, bàn khóa</span>
          </>
        ) : null}
      </span>
      <span className="ty-room-bet" title={`${formatKen(room.bet)} KEN`}>
        <b aria-hidden="true">{formatKenShort(room.bet)}</b>
        <span className="ty-visually-hidden">{formatKen(room.bet)} KEN</span>
        <img src={kenUrl} alt="" draggable={false} />
      </span>
      <span className={action === 'join' ? 'ty-room-seats' : 'ty-room-seats ty-room-seats-off'}>
        {roomSeatsLabel(room)}
        <span className="ty-visually-hidden"> chỗ</span>
      </span>
      <span className="ty-room-cell-act">
        {action === 'join' ? (
          <button
            type="button"
            className="ty-btn ty-btn-gold ty-room-act"
            aria-label={`Tham gia bàn của ${owner}`}
            disabled={blocked}
            aria-busy={busy || undefined}
            aria-disabled={busy || undefined}
            onClick={() => onJoin(room)}
          >
            Tham gia
          </button>
        ) : null}
        {action === 'full' ? (
          <button type="button" className="ty-btn ty-room-act ty-room-act-off" aria-label={`Bàn của ${owner} đã đủ người`} disabled>
            Tham gia
          </button>
        ) : null}
        {action === 'watch' ? (
          <button
            type="button"
            className="ty-btn ty-btn-paper ty-room-act"
            aria-label={`Xem bàn của ${owner}`}
            disabled={blocked}
            aria-busy={busy || undefined}
            aria-disabled={busy || undefined}
            onClick={() => onWatch(room)}
          >
            Xem
          </button>
        ) : null}
        {action === 'playing' ? <span className="ty-room-playing">Đang chơi</span> : null}
      </span>
    </li>
  );
}
