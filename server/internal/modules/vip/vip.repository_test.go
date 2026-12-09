package vip

import (
	"testing"
	"time"

	"ola-chat-server/internal/modules/setting"
)

func TestExtendEnd(t *testing.T) {
	now := time.Date(2026, 11, 13, 12, 0, 0, 0, time.UTC)
	future := now.Add(48 * time.Hour)
	past := now.Add(-48 * time.Hour)

	cases := []struct {
		name    string
		current *time.Time
		want    time.Time
	}{
		{"no vip", nil, now.Add(72 * time.Hour)},
		{"expired vip", &past, now.Add(72 * time.Hour)},
		{"active vip", &future, future.Add(72 * time.Hour)},
		{"ends now", &now, now.Add(72 * time.Hour)},
	}
	for _, tc := range cases {
		if got := ExtendEnd(now, tc.current, 3); !got.Equal(tc.want) {
			t.Fatalf("%s: got %v want %v", tc.name, got, tc.want)
		}
	}
}

func TestExtendEndBeyondDurationRange(t *testing.T) {
	now := time.Date(2026, 12, 9, 0, 0, 0, 0, time.UTC)
	cases := []struct {
		days int
		want time.Time
	}{
		{30 * setting.VipDeleteRewardMaxDays, time.Date(2326, 9, 28, 0, 0, 0, 0, time.UTC)},
		{100 * setting.VipDeleteRewardMaxDays, time.Date(3026, 4, 11, 0, 0, 0, 0, time.UTC)},
	}
	for _, tc := range cases {
		got := ExtendEnd(now, nil, tc.days)
		if !got.Equal(tc.want) || !got.After(now) {
			t.Fatalf("days %d: got %v want %v", tc.days, got, tc.want)
		}
	}
}

func TestDaysUntil(t *testing.T) {
	now := time.Date(2026, 12, 9, 12, 0, 0, 500, time.UTC)
	cases := []struct {
		name  string
		end   time.Time
		whole int
		ceil  int
	}{
		{"exact days", now.Add(72 * time.Hour), 3, 3},
		{"just under a day", now.Add(24*time.Hour - time.Nanosecond), 0, 1},
		{"just over days", now.Add(48*time.Hour + time.Nanosecond), 2, 3},
		{"beyond duration range", time.Date(3026, 4, 11, 12, 0, 0, 500, time.UTC), 100 * setting.VipDeleteRewardMaxDays, 100 * setting.VipDeleteRewardMaxDays},
	}
	for _, tc := range cases {
		if got := wholeDaysUntil(now, tc.end); got != tc.whole {
			t.Fatalf("%s whole: got %d want %d", tc.name, got, tc.whole)
		}
		if got := daysUntilCeil(now, tc.end); got != tc.ceil {
			t.Fatalf("%s ceil: got %d want %d", tc.name, got, tc.ceil)
		}
	}
}
