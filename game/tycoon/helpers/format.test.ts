import { describe, expect, it } from 'vitest';
import { formatDelta, formatKenShort } from './format';

describe('formatKenShort', () => {
  it('giữ nguyên số dưới 10 nghìn', () => {
    expect(formatKenShort(0)).toBe('0');
    expect(formatKenShort(500)).toBe('500');
    expect(formatKenShort(9_999)).toBe('9.999');
  });

  it('rút gọn số lớn, làm tròn xuống để không nói quá', () => {
    expect(formatKenShort(10_000)).toBe('10k');
    expect(formatKenShort(50_000)).toBe('50k');
    expect(formatKenShort(100_000)).toBe('100k');
    expect(formatKenShort(999_999)).toBe('999k');
    expect(formatKenShort(1_000_000)).toBe('1 tr');
    expect(formatKenShort(1_590_000)).toBe('1,5 tr');
    expect(formatKenShort(99_999_999)).toBe('99 tr');
    expect(formatKenShort(536_870_911)).toBe('536 tr');
  });
});

describe('formatDelta', () => {
  it('luôn ghi dấu, dấu trừ chỉ một lần', () => {
    expect(formatDelta(1_500)).toBe('+1.500\u00a0tr');
    expect(formatDelta(-140)).toBe('−140\u00a0tr');
  });
});
