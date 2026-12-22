package models

import (
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

const (
	FarmOperationCreate      = "create"
	FarmOperationActions     = "actions"
	FarmOperationRestart     = "restart"
	FarmOperationExchange    = "exchange"
	FarmOperationCancelOrder = "cancel_order"
	FarmOperationAdminEdit   = "admin_edit"
	FarmOperationAdminReset  = "admin_reset"
)

type Farm struct {
	ID             uuid.UUID       `gorm:"type:uuid;primary_key;default:gen_random_uuid()"`
	UserID         uuid.UUID       `gorm:"type:uuid;not null"`
	State          json.RawMessage `gorm:"type:jsonb;not null"`
	Revision       int64           `gorm:"not null"`
	Epoch          int             `gorm:"not null"`
	CatalogVersion string          `gorm:"type:varchar(32);not null"`
	SettledAtMs    int64           `gorm:"not null"`
	BlockedAt      *time.Time
	BlockedReason  *string `gorm:"type:varchar(255)"`
	CreatedAt      time.Time
	UpdatedAt      time.Time
}

func (Farm) TableName() string {
	return "farms"
}

type FarmOperation struct {
	ID            int64           `gorm:"primary_key;->"`
	FarmID        uuid.UUID       `gorm:"type:uuid;not null"`
	CommandID     uuid.UUID       `gorm:"type:uuid;not null"`
	Kind          string          `gorm:"type:varchar(16);not null"`
	RequestHash   string          `gorm:"type:varchar(64);not null"`
	Epoch         int             `gorm:"not null"`
	Revision      int64           `gorm:"not null"`
	Applied       int             `gorm:"not null"`
	ErrorCode     *string         `gorm:"type:varchar(64)"`
	Actions       json.RawMessage `gorm:"type:jsonb"`
	CoinsDelta    int64           `gorm:"not null"`
	DiamondsDelta int64           `gorm:"not null"`
	XPDelta       int64           `gorm:"column:xp_delta;not null"`
	CoinsAfter    int64           `gorm:"not null"`
	DiamondsAfter int64           `gorm:"not null"`
	AdminID       *uuid.UUID      `gorm:"type:uuid"`
	Note          *string         `gorm:"type:varchar(255)"`
	CreatedAt     time.Time
}

func (FarmOperation) TableName() string {
	return "farm_operations"
}

type FarmKenExchange struct {
	OrderID          uuid.UUID `gorm:"type:uuid;primary_key"`
	UserID           uuid.UUID `gorm:"type:uuid;not null"`
	FarmID           uuid.UUID `gorm:"type:uuid;not null"`
	Diamonds         int       `gorm:"not null"`
	Ken              int       `gorm:"not null"`
	KenPerDiamond    int       `gorm:"not null"`
	KenTransactionID uuid.UUID `gorm:"type:uuid;not null"`
	KenAfter         int       `gorm:"not null"`
	DiamondsAfter    int64     `gorm:"not null"`
	CreatedAt        time.Time
}

func (FarmKenExchange) TableName() string {
	return "farm_ken_exchanges"
}
