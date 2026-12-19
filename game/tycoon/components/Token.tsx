import type { CSSProperties } from 'react';
import { seatColor } from '../helpers/player';
import { pawnArt } from './art';

export function Token({
  seat,
  tile,
  corner,
  x,
  y,
  z,
  scale,
  toward,
  active,
  offer,
}: {
  seat: number;
  tile: number;
  corner: boolean;
  x: number;
  y: number;
  z: number;
  scale: number;
  toward?: string;
  active: boolean;
  offer: boolean;
}) {
  return (
    <span
      className={['ty-s6-pawn', active ? 'ty-s6-pawn-active' : '', offer ? 'ty-s6-pawn-offer' : '', corner ? 'ty-s6-pawn-corner' : ''].join(' ')}
      data-pawn={seat}
      data-pawn-tile={tile}
      style={{ left: `${x}%`, top: `${y}%`, zIndex: z, '--seat': seatColor(seat), '--pscale': scale } as CSSProperties}
      aria-hidden="true"
    >
      {toward ? <i className={`ty-s6-ptoward ty-s6-ptoward-${toward}`} /> : null}
      <span className="ty-s6-pmove" data-pawn-move>
        <span className="ty-s6-pshadow" data-pawn-shadow />
        <span className="ty-s6-pbody" data-pawn-body>
          <img src={pawnArt(seat)} alt="" draggable={false} />
        </span>
      </span>
    </span>
  );
}
