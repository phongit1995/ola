package adminuser

import (
	"testing"
	"time"
)

func TestIsValidEmail(t *testing.T) {
	valid := []string{"a@gmail.com", "a.b+c@sub.example.vn"}
	invalid := []string{"", "abc", "a@b", "a b@gmail.com", "Name <a@gmail.com>", "@gmail.com"}
	for _, e := range valid {
		if !isValidEmail(e) {
			t.Errorf("expected %q valid", e)
		}
	}
	for _, e := range invalid {
		if isValidEmail(e) {
			t.Errorf("expected %q invalid", e)
		}
	}
}

func TestParseDateOfBirth(t *testing.T) {
	now := time.Date(2026, time.December, 10, 12, 0, 0, 0, time.UTC)

	if dob, err := parseDateOfBirth("  ", now); err != nil || dob != nil {
		t.Fatalf("expected blank to clear, got %v %v", dob, err)
	}
	dob, err := parseDateOfBirth("1995-03-20", now)
	if err != nil || dob.Format(dateOfBirthLayout) != "1995-03-20" {
		t.Fatalf("expected 1995-03-20, got %v %v", dob, err)
	}
	for _, bad := range []string{"20/03/1995", "1899-12-31", "2026-12-11"} {
		if _, err := parseDateOfBirth(bad, now); err == nil {
			t.Errorf("expected %q rejected", bad)
		}
	}
}
