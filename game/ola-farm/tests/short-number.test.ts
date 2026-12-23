import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setLocale, shortNumber } from '../assets/farm/scripts/core/i18n/I18n';

test('a million and more is written short, cut and never rounded up', () => {
  setLocale('vi');
  assert.equal(shortNumber(928_380), '928.380');
  assert.equal(shortNumber(1_234_567), '1,23 Tr');
  assert.equal(shortNumber(1_999_999), '1,99 Tr');
  assert.equal(shortNumber(12_345_678), '12,3 Tr');
  assert.equal(shortNumber(123_456_789), '123 Tr');
  assert.equal(shortNumber(3_080_000), '3,08 Tr');
  assert.equal(shortNumber(2_500_000_000), '2,5 Tỷ');
  assert.equal(shortNumber(235_155, 100_000), '235K');
  assert.equal(shortNumber(33_500, 100_000), '33.500');
  assert.equal(shortNumber(1_234_567, 10_000, 1), '1,2 Tr');
  assert.equal(shortNumber(12_345, 10_000, 1), '12,3K');
  assert.equal(shortNumber(1_773, 1000, 1), '1,7K');
  assert.equal(shortNumber(11_787, 1000, 0), '11K');
  setLocale('en');
  assert.equal(shortNumber(1_234_567), '1.23M');
  assert.equal(shortNumber(999_999), '999,999');
  setLocale('vi');
});
