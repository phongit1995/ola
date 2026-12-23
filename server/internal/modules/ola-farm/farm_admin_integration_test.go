package olafarm

import (
	"context"
	"errors"
	"testing"
	"time"

	"ola-chat-server/internal/models"

	"github.com/google/uuid"
)

func (f *fixture) admin() uuid.UUID {
	f.Helper()
	admin := models.AdminUser{Username: "farmadmin" + uuid.NewString()[:8], Password: "x"}
	if err := f.db.Create(&admin).Error; err != nil {
		f.Fatal(err)
	}
	f.Cleanup(func() { f.db.Unscoped().Where("id = ?", admin.ID).Delete(&models.AdminUser{}) })
	return admin.ID
}

func (f *fixture) row() models.Farm {
	f.Helper()
	var row models.Farm
	if err := f.db.First(&row, "user_id = ?", f.userID).Error; err != nil {
		f.Fatal(err)
	}
	return row
}

func TestAdminAdjustMovesTheFarmAndKeepsLastPlayed(t *testing.T) {
	f := newFixture(t, 0)
	adminID := f.admin()
	at, before := f.open()
	played := f.row().UpdatedAt
	time.Sleep(10 * time.Millisecond)
	ctx := context.Background()
	if err := f.service.AdminAdjust(ctx, adminID, f.userID, AdminEdit{Coins: 500, Diamonds: -before.Diamonds, Note: "bù lỗi"}); err != nil {
		t.Fatal(err)
	}
	now, state := f.open()
	if state.Coins != before.Coins+500 || state.Diamonds != 0 || now.Revision != at.Revision+1 || now.Epoch != at.Epoch {
		t.Fatalf("adjust: coins=%d diamonds=%d revision=%d epoch=%d", state.Coins, state.Diamonds, now.Revision, now.Epoch)
	}
	if !f.row().UpdatedAt.Equal(played) {
		t.Fatal("an admin edit counted as the player's last game")
	}
	f.do(f.request(at, plant(0, 1)), StatusStale)
	var entry models.FarmOperation
	if err := f.db.Where("kind = ?", models.FarmOperationAdminEdit).Joins("JOIN farms ON farms.id = farm_operations.farm_id AND farms.user_id = ?", f.userID).First(&entry).Error; err != nil {
		t.Fatal(err)
	}
	if entry.AdminID == nil || *entry.AdminID != adminID || entry.Note == nil || *entry.Note != "bù lỗi" || entry.CoinsDelta != 500 || entry.DiamondsDelta != -before.Diamonds {
		t.Fatalf("operation: %+v", entry)
	}
	if err := f.service.AdminAdjust(ctx, adminID, f.userID, AdminEdit{Diamonds: -1, Note: "thử"}); !errors.Is(err, ErrAdminEditNegative) {
		t.Fatalf("negative: %v", err)
	}
	if err := f.service.AdminAdjust(ctx, adminID, f.userID, AdminEdit{Note: "thử"}); !errors.Is(err, ErrAdminEditEmpty) {
		t.Fatalf("empty: %v", err)
	}
	if err := f.service.AdminAdjust(ctx, adminID, uuid.New(), AdminEdit{Coins: 1, Note: "thử"}); !errors.Is(err, ErrFarmNotFound) {
		t.Fatalf("missing farm: %v", err)
	}
}

func TestAdminResetStartsANewEpoch(t *testing.T) {
	f := newFixture(t, 0)
	adminID := f.admin()
	f.open()
	if err := f.db.Exec("UPDATE farms SET state = state || '{\"diamonds\": 77, \"coins\": 9000, \"xp\": 500}'::jsonb WHERE user_id = ?", f.userID).Error; err != nil {
		t.Fatal(err)
	}
	at, _ := f.open()
	ctx := context.Background()
	if err := f.service.AdminReset(ctx, adminID, f.userID, true, "gian lận"); err != nil {
		t.Fatal(err)
	}
	now, state := f.open()
	if state.Diamonds != 77 || state.XP != 0 || state.RewardedLevel != f.service.catalog.Level(500) || now.Epoch != at.Epoch+1 {
		t.Fatalf("reset keeping diamonds: diamonds=%d xp=%d rewarded=%d epoch=%d", state.Diamonds, state.XP, state.RewardedLevel, now.Epoch)
	}
	f.do(f.request(at, plant(0, 1)), StatusStale)
	if err := f.service.AdminReset(ctx, adminID, f.userID, false, "gian lận"); err != nil {
		t.Fatal(err)
	}
	if _, state = f.open(); state.Diamonds != f.service.catalog.StartingWallet.Diamonds {
		t.Fatalf("reset dropping diamonds: diamonds=%d", state.Diamonds)
	}
}

func TestBlockedPlayerCannotPlayUntilUnblocked(t *testing.T) {
	f := newFixture(t, 100_000)
	at, _ := f.open()
	ctx := context.Background()
	reason := "dùng công cụ"
	if err := f.service.AdminBlock(ctx, f.userID, &reason); err != nil {
		t.Fatal(err)
	}
	if row := f.row(); row.BlockedAt == nil || row.BlockedReason == nil || *row.BlockedReason != reason {
		t.Fatalf("block not stored: %+v", row)
	}
	if _, err := f.service.Open(ctx, f.userID, f.service.catalog.Version); !errors.Is(err, ErrFarmBlocked) {
		t.Fatalf("open: %v", err)
	}
	if _, err := f.service.Actions(ctx, f.userID, f.request(at, plant(0, 1))); !errors.Is(err, ErrFarmBlocked) {
		t.Fatalf("actions: %v", err)
	}
	if _, err := f.exchange(f.order(1)); !errors.Is(err, ErrFarmBlocked) {
		t.Fatalf("exchange: %v", err)
	}
	if f.balance() != 100_000 {
		t.Fatal("a blocked exchange took ken")
	}
	if err := f.service.AdminBlock(ctx, f.userID, nil); err != nil {
		t.Fatal(err)
	}
	if row := f.row(); row.BlockedAt != nil || row.BlockedReason != nil {
		t.Fatalf("unblock not stored: %+v", row)
	}
	f.do(f.request(at, plant(0, 1)), StatusOK)
	if err := f.service.AdminBlock(ctx, uuid.New(), &reason); !errors.Is(err, ErrFarmNotFound) {
		t.Fatalf("missing farm: %v", err)
	}
}
