import { describe, expect, it } from 'vitest';
import { canModerateTable, chatKeys } from './chat';

const line = (id: string | undefined, userId: string, sentAt: number) => ({ id, matchId: 'm', userId, name: userId, text: 'x', sentAt });

describe('chatKeys', () => {
  it('prefers the server id and keeps keys unique', () => {
    expect(chatKeys([line('a', 'u1', 1), line('b', 'u1', 1), line(undefined, 'u2', 5), line(undefined, 'u2', 5)])).toEqual(['a', 'b', 'u2-5', 'u2-5-1']);
  });
});

describe('canModerateTable', () => {
  const owner = { practice: null, spectating: false, matchId: 'm', roomOwnerId: 'me', result: null, user: { id: 'me' } };

  it('is true only for the seated owner of a running online match', () => {
    expect(canModerateTable(owner)).toBe(true);
    expect(canModerateTable({ ...owner, roomOwnerId: 'other' })).toBe(false);
    expect(canModerateTable({ ...owner, roomOwnerId: '', user: null })).toBe(false);
    expect(canModerateTable({ ...owner, spectating: true })).toBe(false);
    expect(canModerateTable({ ...owner, practice: [] })).toBe(false);
    expect(canModerateTable({ ...owner, result: {} })).toBe(false);
    expect(canModerateTable({ ...owner, matchId: '' })).toBe(false);
  });
});
