export interface AwaySeat {
  seat: number;
  deadline: number;
}

export function awayOpponents(awaySeats: Record<number, number>, players: readonly { bankrupt: boolean }[], you: number): AwaySeat[] {
  return Object.entries(awaySeats)
    .map(([seat, deadline]) => ({ seat: Number(seat), deadline }))
    .filter(({ seat }) => seat !== you && players[seat] != null && !players[seat].bankrupt)
    .sort((a, b) => a.deadline - b.deadline);
}

export function awayText(away: readonly AwaySeat[], now: number): string {
  const left = Math.ceil(((away[0]?.deadline ?? 0) - now) / 1000);
  const who = away.length > 1 ? `${away.length} người mất kết nối` : 'mất kết nối';
  return left > 0 ? `${who} · ${left}s` : who;
}
