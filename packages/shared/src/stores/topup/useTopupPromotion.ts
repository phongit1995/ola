import { activeTopupPromotion, nextTopupPromotion } from '../../lib/topup';
import type { TopupPromotion } from '../../types/api/settings.type';
import { useMinuteNow } from '../useMinuteNow';

export interface TopupPromotionState {
  active: TopupPromotion | null;
  upcoming: TopupPromotion | null;
}

export function useTopupPromotion(promotions: TopupPromotion[] | undefined): TopupPromotionState {
  const now = useMinuteNow();
  const active = activeTopupPromotion(promotions, now);
  return { active, upcoming: active == null ? nextTopupPromotion(promotions, now) : null };
}
