import type { TFunction } from 'i18next';
import type { TopupBonusTier, TopupPromotion } from '../types/api/settings.type';
import { formatClockHM } from './datetime';
import { formatVnd } from './number';

export interface TopupKenQuote {
  base: number;
  bonusPercent: number;
  bonus: number;
  total: number;
}

export function activeTopupPromotion(promotions: TopupPromotion[] | undefined, nowMs: number): TopupPromotion | null {
  return promotions?.find((promotion) => Date.parse(promotion.startAt) <= nowMs && nowMs < Date.parse(promotion.endAt)) ?? null;
}

export function nextTopupPromotion(promotions: TopupPromotion[] | undefined, nowMs: number): TopupPromotion | null {
  return promotions?.find((promotion) => Date.parse(promotion.startAt) > nowMs) ?? null;
}

export function topupPromotionPercentFor(amountVnd: number, promotion: TopupPromotion | null | undefined): number {
  return promotion != null && amountVnd >= promotion.minAmount ? promotion.percent : 0;
}

export function topupBonusPercentFor(amountVnd: number, tiers: TopupBonusTier[], promotion?: TopupPromotion | null): number {
  let percent = 0;
  let bestMin = -1;
  for (const tier of tiers) {
    if (amountVnd >= tier.minAmount && tier.minAmount > bestMin) {
      bestMin = tier.minAmount;
      percent = tier.percent;
    }
  }
  return percent + topupPromotionPercentFor(amountVnd, promotion);
}

export function quoteTopupKen(amountVnd: number, tiers: TopupBonusTier[] = [], promotion?: TopupPromotion | null): TopupKenQuote {
  const bonusPercent = topupBonusPercentFor(amountVnd, tiers, promotion);
  const bonus = Math.floor((amountVnd * bonusPercent) / 100);
  return { base: amountVnd, bonusPercent, bonus, total: amountVnd + bonus };
}

export function formatTopupPromotionTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${formatClockHM(iso)} ${day}/${month}`;
}

export function topupPromotionBannerText(t: TFunction, active: TopupPromotion | null, upcoming: TopupPromotion | null): string | null {
  const promotion = active ?? upcoming;
  if (promotion == null) return null;
  const name = promotion.name.trim() || t('ken.buy.promoDefaultName');
  if (active == null) return t('ken.buy.promoUpcoming', { name, percent: promotion.percent, start: formatTopupPromotionTime(promotion.startAt) });
  const end = formatTopupPromotionTime(promotion.endAt);
  if (promotion.minAmount > 0) return t('ken.buy.promoActiveMin', { name, percent: promotion.percent, min: formatVnd(promotion.minAmount), end });
  return t('ken.buy.promoActive', { name, percent: promotion.percent, end });
}
