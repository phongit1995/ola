package setting

import (
	"testing"
	"time"

	"ola-chat-server/internal/models"
)

var promoDay = time.Date(2026, 12, 20, 0, 0, 0, 0, time.FixedZone("ICT", 7*3600))

func promotedTopupConfig() TopupConfig {
	cfg := tieredTopupConfig()
	cfg.Promotions = []TopupPromotion{
		{Name: "Ngày vàng", StartAt: promoDay, EndAt: promoDay.Add(24 * time.Hour), Percent: 20},
		{Name: "Cuối tuần", StartAt: promoDay.Add(48 * time.Hour), EndAt: promoDay.Add(72 * time.Hour), Percent: 15, MinAmount: 200_000},
	}
	return cfg
}

func TestTopupQuoteAddsRunningPromotionOnTopOfTier(t *testing.T) {
	cfg := promotedTopupConfig()
	noon := promoDay.Add(12 * time.Hour)
	cases := []struct {
		name    string
		amount  int64
		at      time.Time
		percent int
	}{
		{"before promotion", 100_000, promoDay.Add(-time.Minute), 10},
		{"promotion only", 50_000, noon, 20},
		{"tier plus promotion", 100_000, noon, 30},
		{"top tier plus promotion", 500_000, noon, 40},
		{"late bank callback inside grace", 100_000, promoDay.Add(24*time.Hour + TopupPromotionGrace - time.Second), 30},
		{"after grace", 100_000, promoDay.Add(24*time.Hour + TopupPromotionGrace), 10},
		{"below promotion minimum", 100_000, promoDay.Add(60 * time.Hour), 10},
		{"reaches promotion minimum", 200_000, promoDay.Add(60 * time.Hour), 25},
	}
	for _, tc := range cases {
		quote := cfg.QuoteKen(tc.amount, tc.at)
		if quote.BonusPercent != tc.percent || quote.Bonus != tc.amount*int64(tc.percent)/100 || quote.Total != tc.amount+quote.Bonus {
			t.Fatalf("%s: got %+v, want percent %d", tc.name, quote, tc.percent)
		}
	}
}

func TestTopupPromotionRunningBeatsPreviousGrace(t *testing.T) {
	cfg := tieredTopupConfig()
	cfg.Promotions = []TopupPromotion{
		{Name: "Hôm qua", StartAt: promoDay, EndAt: promoDay.Add(24 * time.Hour), Percent: 20},
		{Name: "Hôm nay", StartAt: promoDay.Add(24 * time.Hour), EndAt: promoDay.Add(48 * time.Hour), Percent: 50},
	}
	if got := cfg.QuoteKen(50_000, promoDay.Add(24*time.Hour+5*time.Minute)); got.BonusPercent != 50 {
		t.Fatalf("running promotion should win over previous grace, got %+v", got)
	}
	cfg.Promotions[1].StartAt = promoDay.Add(24*time.Hour + 10*time.Minute)
	if got := cfg.QuoteKen(50_000, promoDay.Add(24*time.Hour+5*time.Minute)); got.BonusPercent != 20 {
		t.Fatalf("gap before next promotion should keep previous grace, got %+v", got)
	}
}

func TestUpcomingTopupPromotionsHidesEnded(t *testing.T) {
	cfg := promotedTopupConfig()
	if got := cfg.UpcomingPromotions(promoDay.Add(-time.Hour)); len(got) != 2 {
		t.Fatalf("expected both promotions before they start, got %d", len(got))
	}
	got := cfg.UpcomingPromotions(promoDay.Add(30 * time.Hour))
	if len(got) != 1 || got[0].Name != "Cuối tuần" {
		t.Fatalf("expected only the weekend promotion, got %+v", got)
	}
	if got := cfg.UpcomingPromotions(promoDay.Add(100 * time.Hour)); len(got) != 0 {
		t.Fatalf("expected none after all ended, got %+v", got)
	}
}

func TestNormalizeTopupPromotions(t *testing.T) {
	got := normalizeTopupPromotions([]TopupPromotion{
		{Name: " B ", StartAt: promoDay.Add(48 * time.Hour), EndAt: promoDay.Add(72 * time.Hour), Percent: 10},
		{Name: "bad range", StartAt: promoDay, EndAt: promoDay, Percent: 10},
		{Name: "no percent", StartAt: promoDay, EndAt: promoDay.Add(time.Hour), Percent: 0},
		{Name: "A", StartAt: promoDay, EndAt: promoDay.Add(time.Hour), Percent: 5},
	})
	if len(got) != 2 || got[0].Name != "A" || got[1].Name != "B" {
		t.Fatalf("unexpected normalized promotions: %+v", got)
	}
}

func promotionValue(start, end string, percent int) map[string]interface{} {
	return map[string]interface{}{"name": "KM", "startAt": start, "endAt": end, "percent": percent, "minAmount": 0}
}

func TestValidateTopupValuePromotions(t *testing.T) {
	ok := validTopupValue()
	ok["promotions"] = []interface{}{
		promotionValue("2026-12-20T00:00:00+07:00", "2026-12-21T00:00:00+07:00", 20),
		promotionValue("2026-12-21T00:00:00+07:00", "2026-12-22T00:00:00+07:00", 10),
	}
	if err := ValidateTopupValue(ok); err != nil {
		t.Fatalf("back to back promotions must be valid, got %v", err)
	}

	cases := map[string]interface{}{
		"overlap": []interface{}{
			promotionValue("2026-12-20T00:00:00+07:00", "2026-12-21T00:00:00+07:00", 20),
			promotionValue("2026-12-20T12:00:00+07:00", "2026-12-22T00:00:00+07:00", 10),
		},
		"end before start": []interface{}{promotionValue("2026-12-21T00:00:00+07:00", "2026-12-20T00:00:00+07:00", 20)},
		"zero percent":     []interface{}{promotionValue("2026-12-20T00:00:00+07:00", "2026-12-21T00:00:00+07:00", 0)},
		"percent too high": []interface{}{promotionValue("2026-12-20T00:00:00+07:00", "2026-12-21T00:00:00+07:00", 501)},
		"missing time":     []interface{}{map[string]interface{}{"name": "KM", "percent": 10, "minAmount": 0}},
		"bad time":         []interface{}{promotionValue("20/12/2026", "2026-12-21T00:00:00+07:00", 20)},
		"unknown field":    []interface{}{map[string]interface{}{"name": "KM", "startAt": "2026-12-20T00:00:00+07:00", "endAt": "2026-12-21T00:00:00+07:00", "percent": 10, "minAmount": 0, "note": "x"}},
		"name too long": []interface{}{map[string]interface{}{
			"name": "Khuyến mãi nạp KEN cực lớn dịp cuối năm dành cho tất cả người dùng Ola", "startAt": "2026-12-20T00:00:00+07:00",
			"endAt": "2026-12-21T00:00:00+07:00", "percent": 10, "minAmount": 0,
		}},
	}
	for name, promotions := range cases {
		value := validTopupValue()
		value["promotions"] = promotions
		if err := ValidateTopupValue(models.JSONB(value)); err == nil {
			t.Fatalf("%s: expected validation error", name)
		}
	}
}
