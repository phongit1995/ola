import { useShallow } from 'zustand/react/shallow';
import { useTycoon } from '../store/useTycoon';
import { TurnRing, URGENT_SECONDS } from './TurnRing';

export function DialogClock() {
  const { deadline, timerLeftMs } = useTycoon(useShallow((s) => ({ deadline: s.deadline, timerLeftMs: s.timerLeftMs })));
  if (deadline <= 0) return null;
  const seconds = Math.max(0, Math.ceil(timerLeftMs / 1000));
  return (
    <span className={`ty-dialog-clock ${seconds <= URGENT_SECONDS ? 'ty-dialog-clock-late' : ''}`} role="timer" aria-label={`Còn ${seconds} giây`}>
      <TurnRing leftMs={timerLeftMs} />
      <b>{seconds}</b>
    </span>
  );
}
