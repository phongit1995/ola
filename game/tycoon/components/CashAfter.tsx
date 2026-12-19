import { formatMoney } from '../helpers/format';

export function CashAfter({ cash, change, verb }: { cash: number; change: number; verb: string }) {
  const after = cash + change;
  if (after < 0) {
    return (
      <p className="ty-cash-after ty-cash-after-short">
        <span>Bạn có {formatMoney(cash)}</span>
        <b>Thiếu {formatMoney(-after)}</b>
      </p>
    );
  }
  return (
    <p className="ty-cash-after">
      <span>Bạn có {formatMoney(cash)}</span>
      <span>
        {verb} còn <b>{formatMoney(after)}</b>
      </span>
    </p>
  );
}
