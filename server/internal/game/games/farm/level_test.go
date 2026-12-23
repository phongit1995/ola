package farm

import "testing"

func TestLevelThresholdsMatchLevel(t *testing.T) {
	c := testCatalog(t)
	for i, xp := range c.LevelThresholds() {
		if got := c.Level(xp); got != int64(i+2) {
			t.Fatalf("xp %d is level %d, want %d", xp, got, i+2)
		}
		if got := c.Level(xp - 1); got != int64(i+1) {
			t.Fatalf("xp %d is level %d, want %d", xp-1, got, i+1)
		}
	}
}
