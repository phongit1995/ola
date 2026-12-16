import { describe, expect, it } from 'vitest';
import { newGame } from '../logic/engine';
import type { GameState, TycoonView } from '../logic/types';
import { viewFor } from '../logic/view';
import { endStory, hasUnseenFinale, type EndStoryInput } from './endStory';

const names = ['Bạn', 'lan', 'minh'];

function story(patch: Partial<GameState>, input: Partial<EndStoryInput> = {}, count = 3) {
  const state = viewFor({ ...newGame(5, count), finished: true, ...patch }, 0);
  return endStory({ state, you: 0, order: [1, 0, 2].slice(0, count), nameOf: (seat) => names[seat] ?? '?', reason: 'win', forfeited: false, bankruptText: '', ...input });
}

function withPlayer(seat: number, patch: object, count = 3) {
  return newGame(5, count).players.map((p, i) => (i === seat ? { ...p, ...patch } : p));
}

describe('endStory', () => {
  it('names the winning tiles and tells a loser why money did not matter', () => {
    const tiles = newGame(5, 3).tiles.map((t, idx) => ([1, 3, 5, 7].includes(idx) ? { owner: 1, houses: 0 } : t));
    const end = story({ tiles, winner: 1, endReason: 'line' });
    expect(end.banner).toBe('LAN THẮNG!');
    expect(end.headline).toBe('lan gom trọn thành phố một cạnh bàn');
    expect(end.detail).toContain('thắng ngay');
    expect(end.tiles).toEqual([1, 3, 5, 7]);
  });

  it('compares assets when rounds run out', () => {
    const players = withPlayer(1, { cash: 5000 });
    const end = story({ players, endReason: 'rounds' });
    expect(end.headline).toBe('Hết 30 vòng');
    expect(end.detail).toContain('lan có 5.000');
    expect(end.detail).toContain('bạn có');
  });

  it('separates a timeout elimination from giving up', () => {
    const players = withPlayer(0, { quit: true, bankrupt: true });
    expect(story({ players, endReason: 'last' }, { reason: 'timeout' }).headline).toContain('hết giờ 3 lần');
    expect(story({ players, endReason: 'last' }, { forfeited: true, reason: 'forfeit' }).headline).toBe('Bạn đã bỏ cuộc');
  });

  it('explains how the last opponent left', () => {
    const players = withPlayer(1, { quit: true, bankrupt: true }, 2);
    const base = { players, bankruptOrder: [1], endReason: 'last' as const };
    const input = { order: [0, 1] };
    expect(story(base, { ...input, reason: 'forfeit' }, 2).headline).toBe('lan bỏ cuộc');
    expect(story(base, { ...input, reason: 'disconnect' }, 2).headline).toBe('lan mất kết nối quá lâu');
    expect(story({ ...base, players: withPlayer(1, { bankrupt: true }, 2) }, input, 2).headline).toBe('lan phá sản');
  });

  it('keeps the debt that bankrupted the player', () => {
    const players = withPlayer(0, { bankrupt: true });
    expect(story({ players, endReason: 'last', winner: 1 }, { bankruptText: 'Phải trả lan 500 tr' }).detail).toBe('Phải trả lan 500 tr');
  });
});

describe('hasUnseenFinale', () => {
  const at = (moveCount: number, finished: boolean, steps = 1): TycoonView =>
    ({ ...viewFor({ ...newGame(5, 2), moveCount, finished }, 0), steps: Array.from({ length: steps }, () => ({ kind: 'finish' as const, by: -1 })) });

  it('replays only the one move the board has not shown', () => {
    expect(hasUnseenFinale(at(4, false), at(5, true))).toBe(true);
    expect(hasUnseenFinale(at(4, false), at(4, true))).toBe(true);
    expect(hasUnseenFinale(at(5, true), at(5, true))).toBe(false);
    expect(hasUnseenFinale(at(2, false), at(5, true))).toBe(false);
    expect(hasUnseenFinale(at(4, false), at(5, true, 0))).toBe(false);
    expect(hasUnseenFinale(null, at(5, true))).toBe(false);
  });
});
