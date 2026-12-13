import {
  activeTopupPromotion,
  nextTopupPromotion,
  quoteTopupKen,
  topupBonusPercentFor,
  topupPromotionBannerText,
} from '@ola/shared/lib';
import type { TopupPromotion } from '@ola/shared/types';

const tiers = [{ minAmount: 100_000, percent: 10 }];
const day = Date.parse('2026-12-20T00:00:00+07:00');
const hour = 3_600_000;
const allDay: TopupPromotion = {
  name: 'Ngày vàng',
  startAt: new Date(day).toISOString(),
  endAt: new Date(day + 24 * hour).toISOString(),
  percent: 20,
  minAmount: 0,
};
const weekend: TopupPromotion = {
  name: '',
  startAt: new Date(day + 48 * hour).toISOString(),
  endAt: new Date(day + 72 * hour).toISOString(),
  percent: 15,
  minAmount: 200_000,
};
const promotions = [allDay, weekend];

const t = ((key: string, values?: Record<string, unknown>) => `${key} ${JSON.stringify(values ?? {})}`) as never;

describe('topup promotions', () => {
  it('picks the running promotion and the next one by device time', () => {
    expect(activeTopupPromotion(promotions, day - 1)).toBeNull();
    expect(nextTopupPromotion(promotions, day - 1)).toBe(allDay);
    expect(activeTopupPromotion(promotions, day + hour)).toBe(allDay);
    expect(activeTopupPromotion(promotions, day + 24 * hour)).toBeNull();
    expect(nextTopupPromotion(promotions, day + 24 * hour)).toBe(weekend);
    expect(activeTopupPromotion(undefined, day)).toBeNull();
  });

  it('adds the promotion percent on top of the tier like the server', () => {
    expect(quoteTopupKen(100_000, tiers, allDay)).toEqual({ base: 100_000, bonusPercent: 30, bonus: 30_000, total: 130_000 });
    expect(quoteTopupKen(50_000, tiers, allDay).bonusPercent).toBe(20);
    expect(topupBonusPercentFor(100_000, tiers, weekend)).toBe(10);
    expect(topupBonusPercentFor(200_000, tiers, weekend)).toBe(25);
    expect(quoteTopupKen(100_000, tiers).bonusPercent).toBe(10);
  });

  it('builds the banner text for running, minimum and upcoming promotions', () => {
    expect(topupPromotionBannerText(t, null, null)).toBeNull();
    expect(topupPromotionBannerText(t, allDay, null)).toContain('ken.buy.promoActive ');
    expect(topupPromotionBannerText(t, weekend, null)).toContain('ken.buy.promoActiveMin');
    expect(topupPromotionBannerText(t, null, weekend)).toContain('ken.buy.promoUpcoming');
    expect(topupPromotionBannerText(t, null, weekend)).toContain('"name":"ken.buy.promoDefaultName');
  });
});
