import { STRINGS_VI } from './Strings.vi.constants';
import { STRINGS_EN } from './Strings.en.constants';
import type { Locale, StringKey, StringParams } from './I18n.types';

const TABLES: Readonly<Record<Locale, Readonly<Record<StringKey, string>>>> = { vi: STRINGS_VI, en: STRINGS_EN };
let current: Locale = 'vi';

/** `vi` or `en` from a language tag such as `en-US`; null for anything else. */
export function parseLocale(value: unknown): Locale | null {
  const tag = typeof value === 'string' ? value.trim().toLowerCase().slice(0, 2) : '';
  return tag === 'vi' || tag === 'en' ? tag : null;
}

/** Chosen once at start-up, before the loading screen draws, from `?lang=` on the game URL. */
export function setLocale(locale: Locale): void {
  current = locale;
}

export function currentLocale(): Locale {
  return current;
}

/** Whole numbers grouped the local way: 7.800 in Vietnamese, 7,800 in English. */
export function localNumber(n: number): string {
  return Math.floor(n).toLocaleString(current === 'en' ? 'en-US' : 'vi-VN');
}

/**
 * A large amount in the room of a small one: 1,23 Tr in Vietnamese, 1.23M in English. Cut, never rounded up, so it
 * never shows more than there is. Amounts under `from` stay whole; `decimals` is the most digits after the comma.
 */
export function shortNumber(n: number, from = 1_000_000, decimals = 2): string {
  const whole = Math.floor(n);
  if (whole < from || whole < 1000) return localNumber(whole);
  const [size, key] =
      whole >= 1e9
        ? ([1e9, 'number.billion'] as const)
        : whole >= 1e6
          ? ([1e6, 'number.million'] as const)
          : ([1e3, 'number.thousand'] as const),
    scaled = whole / size,
    digits = Math.min(decimals, scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2),
    cut = Math.floor(scaled * 10 ** digits + 1e-9) / 10 ** digits;
  return t(key, { value: cut.toLocaleString(current === 'en' ? 'en-US' : 'vi-VN', { maximumFractionDigits: digits }) });
}

/** A number in a sentence reads like every other number on screen. */
const written = (value: string | number): string => (typeof value === 'number' ? localNumber(value) : value);

/** The sentence for `key` in the current language, with `{name}` placeholders filled from `params`. */
export function t(key: StringKey, params?: StringParams): string {
  const template = TABLES[current][key] ?? STRINGS_VI[key];
  return params
    ? template.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? written(params[name]) : match))
    : template;
}
