import { describe, expect, it } from 'vitest';
import { awayOpponents, awayText } from './awaySeats';

const playing = { bankrupt: false };
const out = { bankrupt: true };

describe('awayOpponents', () => {
  it('drops a player who was removed after the reconnect time ran out', () => {
    expect(awayOpponents({ 0: 1000 }, [playing, playing, playing], 1)).toEqual([{ seat: 0, deadline: 1000 }]);
    expect(awayOpponents({ 0: 1000 }, [out, playing, playing], 1)).toEqual([]);
  });

  it('skips my own seat and puts the most urgent player first', () => {
    expect(awayOpponents({ 0: 9000, 1: 100, 2: 4000 }, [playing, playing, playing], 1).map((item) => item.seat)).toEqual([2, 0]);
  });
});

describe('awayText', () => {
  it('counts down and never shows zero seconds', () => {
    expect(awayText([{ seat: 0, deadline: 23_000 }], 0)).toBe('mất kết nối · 23s');
    expect(awayText([{ seat: 0, deadline: 23_000 }], 23_000)).toBe('mất kết nối');
  });

  it('groups several players', () => {
    expect(
      awayText(
        [
          { seat: 2, deadline: 4000 },
          { seat: 0, deadline: 9000 },
        ],
        0,
      ),
    ).toBe('2 người mất kết nối · 4s');
  });
});
