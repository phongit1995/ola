package setting

import (
	"errors"
	"fmt"
	"sort"
	"strings"
	"time"
	"unicode/utf8"
)

const (
	TopupPromotionGrace      = 15 * time.Minute
	topupPromotionsMax       = 50
	topupPromotionNameMax    = 60
	topupPromotionsPublicMax = 5
)

type TopupPromotion struct {
	Name      string    `json:"name"`
	StartAt   time.Time `json:"startAt"`
	EndAt     time.Time `json:"endAt"`
	Percent   int       `json:"percent"`
	MinAmount int       `json:"minAmount"`
}

func (p TopupPromotion) valid() bool {
	return !p.StartAt.IsZero() && p.EndAt.After(p.StartAt) && p.Percent > 0 && p.Percent <= topupBonusPercentMax && p.MinAmount >= 0
}

func (p TopupPromotion) runningAt(at time.Time) bool {
	return !at.Before(p.StartAt) && at.Before(p.EndAt)
}

func (p TopupPromotion) inGraceAt(at time.Time) bool {
	return !at.Before(p.EndAt) && at.Before(p.EndAt.Add(TopupPromotionGrace))
}

func (c TopupConfig) PromotionAt(at time.Time) *TopupPromotion {
	var lastEnded *TopupPromotion
	for i := range c.Promotions {
		promotion := &c.Promotions[i]
		if promotion.runningAt(at) {
			return promotion
		}
		if promotion.inGraceAt(at) && (lastEnded == nil || promotion.EndAt.After(lastEnded.EndAt)) {
			lastEnded = promotion
		}
	}
	return lastEnded
}

func (c TopupConfig) UpcomingPromotions(now time.Time) []TopupPromotion {
	out := make([]TopupPromotion, 0, topupPromotionsPublicMax)
	for _, promotion := range c.Promotions {
		if promotion.EndAt.After(now) && len(out) < topupPromotionsPublicMax {
			out = append(out, promotion)
		}
	}
	return out
}

func normalizeTopupPromotions(promotions []TopupPromotion) []TopupPromotion {
	out := make([]TopupPromotion, 0, len(promotions))
	for _, promotion := range promotions {
		if !promotion.valid() {
			continue
		}
		promotion.Name = strings.TrimSpace(promotion.Name)
		out = append(out, promotion)
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].StartAt.Before(out[j].StartAt) })
	return out
}

func validateTopupPromotions(promotions []TopupPromotion) error {
	if len(promotions) > topupPromotionsMax {
		return fmt.Errorf("tối đa %d đợt khuyến mãi, hãy xoá bớt đợt đã hết", topupPromotionsMax)
	}
	sorted := make([]TopupPromotion, len(promotions))
	copy(sorted, promotions)
	sort.SliceStable(sorted, func(i, j int) bool { return sorted[i].StartAt.Before(sorted[j].StartAt) })
	for i, promotion := range sorted {
		if utf8.RuneCountInString(strings.TrimSpace(promotion.Name)) > topupPromotionNameMax {
			return fmt.Errorf("tên đợt khuyến mãi tối đa %d ký tự", topupPromotionNameMax)
		}
		if promotion.StartAt.IsZero() || promotion.EndAt.IsZero() {
			return errors.New("đợt khuyến mãi cần giờ bắt đầu và giờ kết thúc")
		}
		if !promotion.EndAt.After(promotion.StartAt) {
			return errors.New("giờ kết thúc khuyến mãi phải sau giờ bắt đầu")
		}
		if promotion.Percent <= 0 || promotion.Percent > topupBonusPercentMax {
			return fmt.Errorf("phần trăm khuyến mãi phải từ 1 đến %d", topupBonusPercentMax)
		}
		if promotion.MinAmount < 0 {
			return errors.New("mức nạp tối thiểu của khuyến mãi không được âm")
		}
		if i > 0 && promotion.StartAt.Before(sorted[i-1].EndAt) {
			return errors.New("các đợt khuyến mãi không được trùng giờ nhau")
		}
	}
	return nil
}
