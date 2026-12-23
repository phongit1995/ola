package olafarm

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"sync"
	"testing"
	"time"

	"ola-chat-server/internal/game/games/farm"
	"ola-chat-server/internal/models"
	"ola-chat-server/internal/modules/setting"

	"github.com/google/uuid"
	"go.uber.org/zap"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

const testDSNEnv = "OLA_FARM_TEST_DSN"

type fakeSettings struct{ cfg setting.OlaFarmConfig }

func (f *fakeSettings) GetOlaFarm() (setting.OlaFarmConfig, error) { return f.cfg, nil }

type fakeKen struct {
	sync.Mutex
	balances []int
}

func (f *fakeKen) EmitKenUpdate(_ uuid.UUID, ken int) {
	f.Lock()
	defer f.Unlock()
	f.balances = append(f.balances, ken)
}

type fixture struct {
	*testing.T
	db        *gorm.DB
	service   *Service
	settings  *fakeSettings
	ken       *fakeKen
	userID    uuid.UUID
	sessionID uuid.UUID
}

func newFixture(t *testing.T, ken int) *fixture {
	t.Helper()
	dsn := os.Getenv(testDSNEnv)
	if dsn == "" {
		t.Skipf("set %s to a migrated test database to run this", testDSNEnv)
	}
	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatal(err)
	}
	pool, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = pool.Close() })
	catalog, err := farm.LoadCatalog()
	if err != nil {
		t.Fatal(err)
	}
	f := &fixture{T: t, db: db, settings: &fakeSettings{setting.OlaFarmConfig{Enabled: true, KenExchangeEnabled: true}}, ken: &fakeKen{}}
	f.service = &Service{repo: NewRepository(db), catalog: catalog, settings: f.settings, ken: f.ken, logger: zap.NewNop().Sugar()}
	user := models.User{Username: "farm" + uuid.NewString()[:12], Password: "x", IsActive: true, Ken: ken}
	if err := db.Create(&user).Error; err != nil {
		t.Fatal(err)
	}
	f.userID = user.ID
	session := models.UserSession{UserID: user.ID, RefreshToken: uuid.NewString(), LastActiveAt: time.Now()}
	if err := db.Create(&session).Error; err != nil {
		t.Fatal(err)
	}
	f.sessionID = session.ID
	t.Cleanup(func() { db.Unscoped().Where("id = ?", user.ID).Delete(&models.User{}) })
	return f
}

func (f *fixture) open() (Snapshot, *farm.State) {
	f.Helper()
	resp, err := f.service.Open(context.Background(), f.userID, f.service.catalog.Version)
	if err != nil {
		f.Fatal(err)
	}
	return resp.Snapshot, f.state(resp.Snapshot)
}

func (f *fixture) state(s Snapshot) *farm.State {
	f.Helper()
	var state farm.State
	if err := json.Unmarshal(s.State, &state); err != nil {
		f.Fatal(err)
	}
	return &state
}

func (f *fixture) request(at Snapshot, actions ...farm.Action) *ActionsRequest {
	return &ActionsRequest{CommandID: uuid.New(), CatalogVersion: f.service.catalog.Version, Epoch: at.Epoch, Revision: at.Revision, Actions: actions}
}

func (f *fixture) do(req *ActionsRequest, status string) *CommandResponse {
	f.Helper()
	resp, err := f.service.Actions(context.Background(), f.userID, req)
	if err != nil {
		f.Fatal(err)
	}
	if resp.Status != status {
		f.Fatalf("status = %s (%s), want %s", resp.Status, resp.ErrorCode, status)
	}
	return resp
}

func (f *fixture) rewind(d time.Duration) {
	f.Helper()
	if err := f.db.Exec("UPDATE farms SET settled_at_ms = settled_at_ms - ? WHERE user_id = ?", d.Milliseconds(), f.userID).Error; err != nil {
		f.Fatal(err)
	}
}

func (f *fixture) balance() int {
	f.Helper()
	var user models.User
	if err := f.db.Select("ken").First(&user, "id = ?", f.userID).Error; err != nil {
		f.Fatal(err)
	}
	return user.Ken
}

func (f *fixture) order(diamonds int) *ExchangeRequest {
	return &ExchangeRequest{OrderID: uuid.New(), CatalogVersion: f.service.catalog.Version, Diamonds: diamonds, Ken: diamonds * int(f.service.catalog.KenPerDiamond)}
}

func (f *fixture) exchange(req *ExchangeRequest) (*ExchangeResponse, error) {
	return f.service.Exchange(context.Background(), f.userID, f.sessionID, req)
}

func ptr[T any](v T) *T { return &v }

func plant(plot, crop int) farm.Action {
	return farm.Action{Type: "plant", Plot: &plot, Crop: &crop}
}

func harvest(plot int) farm.Action {
	return farm.Action{Type: "harvest", Plot: &plot}
}

func TestOpenCreatesOneFarmForConcurrentRequests(t *testing.T) {
	f := newFixture(t, 0)
	var wg sync.WaitGroup
	for range 20 {
		wg.Go(func() { _, _ = f.service.Open(context.Background(), f.userID, f.service.catalog.Version) })
	}
	wg.Wait()
	_, state := f.open()
	if state.Coins != 700 || state.Diamonds != 10 || state.Inventory["raw:1"] != 4 {
		t.Fatalf("unexpected start: %d coins, %d diamonds, %v", state.Coins, state.Diamonds, state.Inventory)
	}
	var farms, operations int64
	f.db.Model(&models.Farm{}).Where("user_id = ?", f.userID).Count(&farms)
	f.db.Model(&models.FarmOperation{}).Joins("JOIN farms ON farms.id = farm_operations.farm_id").Where("farms.user_id = ?", f.userID).Count(&operations)
	if farms != 1 || operations != 1 {
		t.Fatalf("farms=%d operations=%d, want one of each", farms, operations)
	}
}

func TestCropGrowsOnServerTime(t *testing.T) {
	f := newFixture(t, 0)
	start, _ := f.open()
	sown := f.do(f.request(start, plant(0, 1)), StatusOK)
	if got := f.state(sown.Snapshot).Coins; got != 680 {
		t.Fatalf("coins after planting = %d", got)
	}
	early := f.do(f.request(sown.Snapshot, harvest(0)), StatusRejected)
	if early.ErrorCode != "harvest.growing" || early.Snapshot.Revision != sown.Snapshot.Revision {
		t.Fatalf("early harvest: %+v", early.ErrorCode)
	}
	f.rewind(5 * time.Minute)
	done := f.do(f.request(early.Snapshot, harvest(0)), StatusOK)
	if got := f.state(done.Snapshot).Inventory["raw:1"]; got != 7 {
		t.Fatalf("wheat = %d, want 7", got)
	}
}

func TestRetriedCommandRunsOnce(t *testing.T) {
	f := newFixture(t, 0)
	start, _ := f.open()
	req := f.request(start, plant(0, 1), plant(1, 1))
	var wg sync.WaitGroup
	for range 30 {
		wg.Go(func() {
			resp, err := f.service.Actions(context.Background(), f.userID, req)
			if err != nil || resp.Status != StatusOK || resp.Applied != 2 {
				t.Errorf("retry: %+v %v", resp, err)
			}
		})
	}
	wg.Wait()
	snapshot, state := f.open()
	if state.Coins != 660 || snapshot.Revision != start.Revision+1 {
		t.Fatalf("coins=%d revision=%d", state.Coins, snapshot.Revision)
	}
	changed := *req
	changed.Actions = []farm.Action{plant(2, 1)}
	if _, err := f.service.Actions(context.Background(), f.userID, &changed); !errors.Is(err, ErrFarmCommandReused) {
		t.Fatalf("reused id with other actions: %v", err)
	}
}

func TestSecondDeviceIsStale(t *testing.T) {
	f := newFixture(t, 0)
	start, _ := f.open()
	f.do(f.request(start, plant(0, 1)), StatusOK)
	stale := f.do(f.request(start, plant(1, 1)), StatusStale)
	if state := f.state(stale.Snapshot); state.Coins != 680 || state.Plots[1].Crop != nil {
		t.Fatalf("stale command changed the farm: %d coins", state.Coins)
	}
}

func TestRejectedBatchKeepsWhatCameBefore(t *testing.T) {
	f := newFixture(t, 0)
	start, _ := f.open()
	req := f.request(start, plant(0, 1), harvest(5), plant(1, 1))
	for range 2 {
		resp := f.do(req, StatusRejected)
		state := f.state(resp.Snapshot)
		if resp.Applied != 1 || resp.ErrorCode != "harvest.growing" || state.Plots[0].Crop == nil || state.Plots[1].Crop != nil {
			t.Fatalf("applied=%d error=%s", resp.Applied, resp.ErrorCode)
		}
	}
}

func TestExchangeChargesOnceForFiftyRequests(t *testing.T) {
	f := newFixture(t, 25_000)
	f.open()
	req := f.order(10)
	var wg sync.WaitGroup
	for range 50 {
		wg.Go(func() {
			if resp, err := f.exchange(req); err != nil || resp.KenAfter != 15_000 {
				t.Errorf("exchange: %+v %v", resp, err)
			}
		})
	}
	wg.Wait()
	_, state := f.open()
	if f.balance() != 15_000 || state.Diamonds != 20 {
		t.Fatalf("ken=%d diamonds=%d", f.balance(), state.Diamonds)
	}
	var debits int64
	f.db.Model(&models.KenTransaction{}).Where("user_id = ? AND type = ?", f.userID, models.KenTxTypeFarmDiamonds).Count(&debits)
	if debits != 1 || len(f.ken.balances) != 1 {
		t.Fatalf("debits=%d notifications=%v", debits, f.ken.balances)
	}
	settled, err := f.service.SettleExchange(context.Background(), f.userID, req.OrderID, f.service.catalog.Version)
	if err != nil || !settled.Completed || f.state(settled.Snapshot).Diamonds != 20 {
		t.Fatalf("settled: %+v %v", settled, err)
	}
}

func TestSettledOrderIsPaidOrNeverPaid(t *testing.T) {
	for range 20 {
		f := newFixture(t, 10_000)
		f.open()
		req := f.order(10)
		var wg sync.WaitGroup
		var paid error
		var settled *SettleResponse
		wg.Go(func() { _, paid = f.exchange(req) })
		wg.Go(func() {
			var err error
			if settled, err = f.service.SettleExchange(context.Background(), f.userID, req.OrderID, f.service.catalog.Version); err != nil {
				t.Errorf("settle: %v", err)
			}
		})
		wg.Wait()
		if t.Failed() {
			return
		}
		if settled.Completed != (paid == nil) || (paid != nil && !errors.Is(paid, ErrExchangeCancelled)) {
			t.Fatalf("completed=%v exchange=%v", settled.Completed, paid)
		}
		want := 10_000
		if settled.Completed {
			want = 0
		}
		if _, err := f.exchange(req); settled.Completed != (err == nil) || f.balance() != want {
			t.Fatalf("late retry: %v ken=%d", err, f.balance())
		}
	}
}

func TestRefusedCommandStaysRefused(t *testing.T) {
	f := newFixture(t, 0)
	at, _ := f.open()
	planted := f.do(f.request(at, plant(0, 1)), StatusOK)
	req := f.request(planted.Snapshot, farm.Action{Type: "harvest", Plot: ptr(0)})
	first := f.do(req, StatusRejected)
	f.rewind(24 * time.Hour)
	again := f.do(req, StatusRejected)
	if again.ErrorCode != first.ErrorCode || again.Snapshot.Revision != planted.Snapshot.Revision {
		t.Fatalf("first %+v, again %+v", first, again)
	}
	other := *req
	other.Actions = []farm.Action{plant(1, 1)}
	if _, err := f.service.Actions(context.Background(), f.userID, &other); !errors.Is(err, ErrFarmCommandReused) {
		t.Fatalf("reused id: %v", err)
	}
	f.do(f.request(again.Snapshot, farm.Action{Type: "harvest", Plot: ptr(0)}), StatusOK)
}

func TestExchangeOrdersCannotSpendTheSameKen(t *testing.T) {
	f := newFixture(t, 10_000)
	f.open()
	var wg sync.WaitGroup
	var mu sync.Mutex
	paid, short := 0, 0
	for range 10 {
		wg.Go(func() {
			_, err := f.exchange(f.order(10))
			mu.Lock()
			defer mu.Unlock()
			switch {
			case err == nil:
				paid++
			case errors.Is(err, ErrExchangeKenShort):
				short++
			default:
				t.Errorf("exchange: %v", err)
			}
		})
	}
	wg.Wait()
	_, state := f.open()
	if paid != 1 || short != 9 || f.balance() != 0 || state.Diamonds != 20 {
		t.Fatalf("paid=%d short=%d ken=%d diamonds=%d", paid, short, f.balance(), state.Diamonds)
	}
}

func TestExchangeRacesWithPlay(t *testing.T) {
	f := newFixture(t, 100_000)
	f.open()
	var wg sync.WaitGroup
	for range 20 {
		wg.Go(func() {
			if _, err := f.exchange(f.order(5)); err != nil {
				t.Errorf("exchange: %v", err)
			}
		})
		wg.Go(func() {
			at, err := f.service.Open(context.Background(), f.userID, f.service.catalog.Version)
			if err != nil {
				t.Errorf("open: %v", err)
				return
			}
			if _, err := f.service.Actions(context.Background(), f.userID, f.request(at.Snapshot, farm.Action{Type: "buyCoins", Pack: ptr(0)})); err != nil {
				t.Errorf("actions: %v", err)
			}
		})
	}
	wg.Wait()
	_, state := f.open()
	bought := (state.Coins - 700) / 250
	if f.balance() != 0 || state.Diamonds != 110-5*bought {
		t.Fatalf("ken=%d diamonds=%d after %d coin packs", f.balance(), state.Diamonds, bought)
	}
}

func TestExchangeRollsBackTogether(t *testing.T) {
	f := newFixture(t, 20_000)
	f.open()
	if err := f.db.Exec("UPDATE farms SET state = jsonb_set(state, '{diamonds}', '9007199254740990') WHERE user_id = ?", f.userID).Error; err != nil {
		t.Fatal(err)
	}
	req := f.order(10)
	if _, err := f.exchange(req); err == nil {
		t.Fatal("an exchange past the diamond limit must fail")
	}
	var debits int64
	f.db.Model(&models.KenTransaction{}).Where("user_id = ?", f.userID).Count(&debits)
	if f.balance() != 20_000 || debits != 0 {
		t.Fatalf("ken=%d debits=%d after a failed exchange", f.balance(), debits)
	}
}

func TestExchangeGuards(t *testing.T) {
	f := newFixture(t, 20_000)
	f.open()
	wrong := f.order(10)
	wrong.Ken = 1000
	if _, err := f.exchange(wrong); !errors.Is(err, ErrExchangePrice) {
		t.Fatalf("wrong price: %v", err)
	}
	f.settings.cfg.KenExchangeEnabled = false
	if _, err := f.exchange(f.order(1)); !errors.Is(err, ErrExchangeClosed) {
		t.Fatalf("closed: %v", err)
	}
	f.settings.cfg.KenExchangeEnabled = true
	if err := f.db.Model(&models.UserSession{}).Where("id = ?", f.sessionID).Update("revoked_at", time.Now()).Error; err != nil {
		t.Fatal(err)
	}
	if _, err := f.exchange(f.order(1)); !errors.Is(err, ErrSessionRevoked) {
		t.Fatalf("revoked session: %v", err)
	}
	if f.balance() != 20_000 {
		t.Fatalf("ken=%d", f.balance())
	}
}

func TestRestartKeepsDiamondsAndPaidLevels(t *testing.T) {
	f := newFixture(t, 0)
	f.open()
	if err := f.db.Exec("UPDATE farms SET state = state || '{\"diamonds\": 77, \"coins\": 9000, \"xp\": 500}'::jsonb WHERE user_id = ?", f.userID).Error; err != nil {
		t.Fatal(err)
	}
	at, _ := f.open()
	resp, err := f.service.Restart(context.Background(), f.userID, &RestartRequest{CommandID: uuid.New(), CatalogVersion: f.service.catalog.Version, Epoch: at.Epoch, Revision: at.Revision})
	if err != nil {
		t.Fatal(err)
	}
	state := f.state(resp.Snapshot)
	if state.Diamonds != 77 || state.Coins != 700 || state.XP != 0 || state.RewardedLevel != f.service.catalog.Level(500) || resp.Snapshot.Epoch != at.Epoch+1 {
		t.Fatalf("restart: diamonds=%d coins=%d xp=%d rewarded=%d epoch=%d", state.Diamonds, state.Coins, state.XP, state.RewardedLevel, resp.Snapshot.Epoch)
	}
	stale := f.request(at, plant(0, 1))
	stale.Revision = resp.Snapshot.Revision
	f.do(stale, StatusStale)
}

func TestOldBuildAndClosedFarmAreRefused(t *testing.T) {
	f := newFixture(t, 0)
	if _, err := f.service.Open(context.Background(), f.userID, "old"); !errors.Is(err, ErrFarmCatalog) {
		t.Fatalf("old build: %v", err)
	}
	f.settings.cfg.Enabled = false
	if _, err := f.service.Open(context.Background(), f.userID, f.service.catalog.Version); !errors.Is(err, ErrFarmDisabled) {
		t.Fatalf("closed farm: %v", err)
	}
}

func TestClockNeverRunsBackwards(t *testing.T) {
	f := newFixture(t, 0)
	start, _ := f.open()
	f.rewind(time.Minute)
	saved := f.do(f.request(start, plant(0, 1)), StatusOK)
	f.rewind(-time.Hour)
	snapshot, after := f.open()
	if want := f.state(saved.Snapshot).Time; after.Time != want || snapshot.ServerTime < saved.Snapshot.ServerTime {
		t.Fatalf("farm time went from %d to %d", want, after.Time)
	}
	f.do(f.request(snapshot, plant(1, 1)), StatusOK)
}
