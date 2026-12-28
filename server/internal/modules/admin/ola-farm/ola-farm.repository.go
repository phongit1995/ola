package adminolafarm

import (
	"context"
	"encoding/json"
	"time"

	"github.com/google/uuid"
	"github.com/lib/pq"
	"gorm.io/gorm"
)

const statsTimezone = "Asia/Ho_Chi_Minh"

var farmSorts = map[string]string{
	"lastPlayed": "f.updated_at",
	"level":      "xp",
	"coins":      "coins",
	"diamonds":   "diamonds",
	"kenSpent":   "ken_spent",
	"created":    "f.created_at",
}

type Repository struct {
	db *gorm.DB
}

func NewRepository(db *gorm.DB) *Repository {
	return &Repository{db: db}
}

type farmRow struct {
	UserID        uuid.UUID  `gorm:"column:user_id"`
	Username      string     `gorm:"column:username"`
	FullName      string     `gorm:"column:full_name"`
	Avatar        string     `gorm:"column:avatar"`
	XP            int64      `gorm:"column:xp"`
	Coins         int64      `gorm:"column:coins"`
	Diamonds      int64      `gorm:"column:diamonds"`
	KenSpent      int64      `gorm:"column:ken_spent"`
	BlockedAt     *time.Time `gorm:"column:blocked_at"`
	BlockedReason *string    `gorm:"column:blocked_reason"`
	CreatedAt     time.Time  `gorm:"column:created_at"`
	UpdatedAt     time.Time  `gorm:"column:updated_at"`
}

func (r *Repository) farms(ctx context.Context) *gorm.DB {
	return r.db.WithContext(ctx).Table("farms f").
		Joins("JOIN users u ON u.id = f.user_id").
		Select(`f.user_id, u.username, u.full_name, u.avatar,
			(f.state->>'xp')::bigint AS xp,
			(f.state->>'coins')::bigint AS coins,
			(f.state->>'diamonds')::bigint AS diamonds,
			COALESCE((SELECT SUM(e.ken) FROM farm_ken_exchanges e WHERE e.farm_id = f.id), 0) AS ken_spent,
			f.blocked_at, f.blocked_reason, f.created_at, f.updated_at`)
}

func (r *Repository) ListFarms(ctx context.Context, f FarmListFilter, limit, offset int) ([]farmRow, int64, error) {
	query := r.farms(ctx)
	if f.Query != "" {
		if id, err := uuid.Parse(f.Query); err == nil {
			query = query.Where("f.user_id = ?", id)
		} else {
			like := "%" + f.Query + "%"
			query = query.Where("u.username ILIKE ? OR u.full_name ILIKE ?", like, like)
		}
	}
	if f.Blocked != nil {
		if *f.Blocked {
			query = query.Where("f.blocked_at IS NOT NULL")
		} else {
			query = query.Where("f.blocked_at IS NULL")
		}
	}
	var total int64
	if err := query.Session(&gorm.Session{}).Count(&total).Error; err != nil {
		return nil, 0, err
	}
	order, ok := farmSorts[f.Sort]
	if !ok {
		order = farmSorts["lastPlayed"]
	}
	var rows []farmRow
	err := query.Order(order + " DESC").Order("f.id").Limit(limit).Offset(offset).Scan(&rows).Error
	return rows, total, err
}

func (r *Repository) FindFarm(ctx context.Context, userID uuid.UUID) (*farmRow, error) {
	var rows []farmRow
	if err := r.farms(ctx).Where("f.user_id = ?", userID).Limit(1).Scan(&rows).Error; err != nil {
		return nil, err
	}
	if len(rows) == 0 {
		return nil, nil
	}
	return &rows[0], nil
}

type operationRow struct {
	ID            int64           `gorm:"column:id"`
	Kind          string          `gorm:"column:kind"`
	Applied       int             `gorm:"column:applied"`
	ErrorCode     *string         `gorm:"column:error_code"`
	Actions       json.RawMessage `gorm:"column:actions"`
	CoinsDelta    int64           `gorm:"column:coins_delta"`
	DiamondsDelta int64           `gorm:"column:diamonds_delta"`
	XPDelta       int64           `gorm:"column:xp_delta"`
	CoinsAfter    int64           `gorm:"column:coins_after"`
	DiamondsAfter int64           `gorm:"column:diamonds_after"`
	AdminID       *uuid.UUID      `gorm:"column:admin_id"`
	AdminUsername *string         `gorm:"column:admin_username"`
	AdminFullName *string         `gorm:"column:admin_full_name"`
	Note          *string         `gorm:"column:note"`
	CreatedAt     time.Time       `gorm:"column:created_at"`
}

func (r *Repository) ListOperations(ctx context.Context, userID uuid.UUID, kind string, limit, offset int) ([]operationRow, int64, error) {
	query := r.db.WithContext(ctx).Table("farm_operations o").
		Joins("JOIN farms f ON f.id = o.farm_id").
		Joins("LEFT JOIN admin_users a ON a.id = o.admin_id").
		Where("f.user_id = ?", userID)
	if kind != "" {
		query = query.Where("o.kind = ?", kind)
	}
	var total int64
	if err := query.Session(&gorm.Session{}).Count(&total).Error; err != nil {
		return nil, 0, err
	}
	var rows []operationRow
	err := query.Select(`o.id, o.kind, o.applied, o.error_code, o.actions, o.coins_delta, o.diamonds_delta, o.xp_delta,
			o.coins_after, o.diamonds_after, o.admin_id, a.username AS admin_username, a.full_name AS admin_full_name, o.note, o.created_at`).
		Order("o.created_at DESC").Order("o.id DESC").Limit(limit).Offset(offset).Scan(&rows).Error
	return rows, total, err
}

type exchangeRow struct {
	OrderID       uuid.UUID `gorm:"column:order_id"`
	Diamonds      int       `gorm:"column:diamonds"`
	Ken           int       `gorm:"column:ken"`
	KenPerDiamond int       `gorm:"column:ken_per_diamond"`
	KenAfter      int       `gorm:"column:ken_after"`
	DiamondsAfter int64     `gorm:"column:diamonds_after"`
	CreatedAt     time.Time `gorm:"column:created_at"`
}

func (r *Repository) ListExchanges(ctx context.Context, userID uuid.UUID, limit, offset int) ([]exchangeRow, int64, error) {
	query := r.db.WithContext(ctx).Table("farm_ken_exchanges").Where("user_id = ?", userID)
	var total int64
	if err := query.Session(&gorm.Session{}).Count(&total).Error; err != nil {
		return nil, 0, err
	}
	var rows []exchangeRow
	err := query.Select("order_id, diamonds, ken, ken_per_diamond, ken_after, diamonds_after, created_at").
		Order("created_at DESC").Limit(limit).Offset(offset).Scan(&rows).Error
	return rows, total, err
}

func (r *Repository) Overview(ctx context.Context, from, to time.Time) (StatsOverview, error) {
	var out StatsOverview
	db := r.db.WithContext(ctx)
	err := db.Raw(`SELECT
			COUNT(*) AS farms,
			COUNT(*) FILTER (WHERE blocked_at IS NOT NULL) AS blocked_farms,
			COUNT(*) FILTER (WHERE created_at >= ? AND created_at < ?) AS new_farms,
			COALESCE(SUM((state->>'coins')::bigint), 0) AS coins,
			COALESCE(SUM((state->>'diamonds')::bigint), 0) AS diamonds
		FROM farms`, from, to).Scan(&out).Error
	if err != nil {
		return out, err
	}
	err = db.Raw(`SELECT COUNT(DISTINCT farm_id) FROM farm_operations
		WHERE kind IN ('actions', 'restart', 'exchange') AND applied > 0 AND created_at >= ? AND created_at < ?`, from, to).
		Scan(&out.ActiveFarms).Error
	if err != nil {
		return out, err
	}
	var exchange struct {
		Exchanges         int64
		ExchangeUsers     int64
		KenExchanged      int64
		DiamondsExchanged int64
	}
	err = db.Raw(`SELECT COUNT(*) AS exchanges, COUNT(DISTINCT user_id) AS exchange_users,
			COALESCE(SUM(ken), 0) AS ken_exchanged, COALESCE(SUM(diamonds), 0) AS diamonds_exchanged
		FROM farm_ken_exchanges WHERE created_at >= ? AND created_at < ?`, from, to).Scan(&exchange).Error
	if err != nil {
		return out, err
	}
	out.Exchanges, out.ExchangeUsers = exchange.Exchanges, exchange.ExchangeUsers
	out.KenExchanged, out.DiamondsExchanged = exchange.KenExchanged, exchange.DiamondsExchanged
	var admin struct {
		AdminEdits    int64
		AdminCoins    int64
		AdminDiamonds int64
	}
	err = db.Raw(`SELECT COUNT(*) AS admin_edits, COALESCE(SUM(coins_delta), 0) AS admin_coins, COALESCE(SUM(diamonds_delta), 0) AS admin_diamonds
		FROM farm_operations WHERE kind = 'admin_edit' AND created_at >= ? AND created_at < ?`, from, to).Scan(&admin).Error
	out.AdminEdits, out.AdminCoins, out.AdminDiamonds = admin.AdminEdits, admin.AdminCoins, admin.AdminDiamonds
	return out, err
}

func (r *Repository) Daily(ctx context.Context, from, to time.Time) ([]StatsDay, error) {
	rows := []StatsDay{}
	err := r.db.WithContext(ctx).Raw(`WITH days AS (
			SELECT day::date AS day, day::timestamp AT TIME ZONE ? AS starts
			FROM generate_series((CAST(? AS timestamptz) AT TIME ZONE ?)::date, ((CAST(? AS timestamptz) - interval '1 microsecond') AT TIME ZONE ?)::date, interval '1 day') AS day
		)
		SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
			(SELECT COUNT(*) FROM farms f WHERE f.created_at >= d.starts AND f.created_at < d.starts + interval '1 day') AS new_farms,
			(SELECT COUNT(DISTINCT o.farm_id) FROM farm_operations o
				WHERE o.kind IN ('actions', 'restart', 'exchange') AND o.applied > 0 AND o.created_at >= d.starts AND o.created_at < d.starts + interval '1 day') AS active_farms,
			(SELECT COALESCE(SUM(e.ken), 0) FROM farm_ken_exchanges e WHERE e.created_at >= d.starts AND e.created_at < d.starts + interval '1 day') AS ken_exchanged,
			(SELECT COALESCE(SUM(e.diamonds), 0) FROM farm_ken_exchanges e WHERE e.created_at >= d.starts AND e.created_at < d.starts + interval '1 day') AS diamonds_exchanged
		FROM days d ORDER BY d.day`, statsTimezone, from, statsTimezone, to, statsTimezone).Scan(&rows).Error
	return rows, err
}

func (r *Repository) Levels(ctx context.Context, thresholds []int64) ([]LevelCount, error) {
	rows := []LevelCount{}
	err := r.db.WithContext(ctx).Raw(`SELECT width_bucket((state->>'xp')::bigint, ?::bigint[]) + 1 AS level, COUNT(*) AS farms
		FROM farms GROUP BY 1 ORDER BY 1`, pq.Array(thresholds)).Scan(&rows).Error
	return rows, err
}
