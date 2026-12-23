package adminolafarm

import (
	"encoding/json"
	"time"

	admincommon "ola-chat-server/internal/modules/admin/common"
)

type FarmListItem struct {
	User          admincommon.UserBrief `json:"user"`
	Level         int64                 `json:"level" example:"12"`
	XP            int64                 `json:"xp" example:"4200"`
	Coins         int64                 `json:"coins" example:"15000"`
	Diamonds      int64                 `json:"diamonds" example:"40"`
	KenSpent      int64                 `json:"kenSpent" example:"10000"`
	Blocked       bool                  `json:"blocked"`
	BlockedAt     *time.Time            `json:"blockedAt,omitempty"`
	BlockedReason *string               `json:"blockedReason,omitempty"`
	CreatedAt     time.Time             `json:"createdAt"`
	LastPlayedAt  time.Time             `json:"lastPlayedAt"`
}

type FarmListFilter struct {
	Query   string
	Blocked *bool
	Sort    string
}

type PlotView struct {
	ID      int        `json:"id"`
	Level   int        `json:"level"`
	Crop    string     `json:"crop,omitempty"`
	ReadyAt *time.Time `json:"readyAt,omitempty"`
	Ready   bool       `json:"ready"`
}

type FieldsView struct {
	Total    int        `json:"total"`
	Unlocked int        `json:"unlocked"`
	Planted  []PlotView `json:"planted"`
}

type PenView struct {
	Plot     int    `json:"plot"`
	Name     string `json:"name"`
	Animal   string `json:"animal"`
	Animals  int    `json:"animals"`
	Capacity int    `json:"capacity"`
	Working  int    `json:"working"`
	Ready    int    `json:"ready"`
}

type JobView struct {
	Name    string    `json:"name"`
	ReadyAt time.Time `json:"readyAt"`
	Ready   bool      `json:"ready"`
}

type MachineView struct {
	ID         int      `json:"id"`
	Name       string   `json:"name"`
	BuildingID string   `json:"buildingId"`
	Capacity   int      `json:"capacity"`
	Job        *JobView `json:"job,omitempty"`
	Waiting    []string `json:"waiting"`
	Tray       []string `json:"tray"`
}

type ItemView struct {
	Key      string `json:"key"`
	Name     string `json:"name"`
	Quantity int64  `json:"quantity"`
}

type FarmDetail struct {
	Summary        FarmListItem    `json:"summary"`
	Epoch          int             `json:"epoch"`
	Revision       int64           `json:"revision"`
	CatalogVersion string          `json:"catalogVersion"`
	SettledAt      time.Time       `json:"settledAt"`
	Earned         int64           `json:"earned"`
	Harvested      int64           `json:"harvested"`
	Sold           int64           `json:"sold"`
	Fields         FieldsView      `json:"fields"`
	Pens           []PenView       `json:"pens"`
	Machines       []MachineView   `json:"machines"`
	Inventory      []ItemView      `json:"inventory"`
	State          json.RawMessage `json:"state" swaggertype:"object"`
}

type AdminBrief struct {
	ID       string `json:"id"`
	Username string `json:"username"`
	FullName string `json:"fullName"`
}

type OperationItem struct {
	ID            int64           `json:"id"`
	Kind          string          `json:"kind" enums:"create,actions,restart,exchange,cancel_order,admin_edit,admin_reset"`
	Applied       int             `json:"applied"`
	ErrorCode     *string         `json:"errorCode,omitempty"`
	Actions       json.RawMessage `json:"actions,omitempty" swaggertype:"array,object"`
	CoinsDelta    int64           `json:"coinsDelta"`
	DiamondsDelta int64           `json:"diamondsDelta"`
	XPDelta       int64           `json:"xpDelta"`
	CoinsAfter    int64           `json:"coinsAfter"`
	DiamondsAfter int64           `json:"diamondsAfter"`
	Admin         *AdminBrief     `json:"admin,omitempty"`
	Note          *string         `json:"note,omitempty"`
	CreatedAt     time.Time       `json:"createdAt"`
}

type ExchangeItem struct {
	OrderID       string    `json:"orderId"`
	Diamonds      int       `json:"diamonds"`
	Ken           int       `json:"ken"`
	KenPerDiamond int       `json:"kenPerDiamond"`
	KenAfter      int       `json:"kenAfter"`
	DiamondsAfter int64     `json:"diamondsAfter"`
	CreatedAt     time.Time `json:"createdAt"`
}

type StatsOverview struct {
	Farms             int64 `json:"farms"`
	BlockedFarms      int64 `json:"blockedFarms"`
	NewFarms          int64 `json:"newFarms"`
	ActiveFarms       int64 `json:"activeFarms"`
	Coins             int64 `json:"coins"`
	Diamonds          int64 `json:"diamonds"`
	Exchanges         int64 `json:"exchanges"`
	ExchangeUsers     int64 `json:"exchangeUsers"`
	KenExchanged      int64 `json:"kenExchanged"`
	DiamondsExchanged int64 `json:"diamondsExchanged"`
	AdminEdits        int64 `json:"adminEdits"`
	AdminCoins        int64 `json:"adminCoins"`
	AdminDiamonds     int64 `json:"adminDiamonds"`
}

type StatsDay struct {
	Date              string `json:"date" example:"2026-12-22"`
	NewFarms          int64  `json:"newFarms"`
	ActiveFarms       int64  `json:"activeFarms"`
	KenExchanged      int64  `json:"kenExchanged"`
	DiamondsExchanged int64  `json:"diamondsExchanged"`
}

type LevelCount struct {
	Level int64 `json:"level"`
	Farms int64 `json:"farms"`
}

type StatsResponse struct {
	Overview StatsOverview `json:"overview"`
	Daily    []StatsDay    `json:"daily"`
	Levels   []LevelCount  `json:"levels"`
}

type AdjustRequest struct {
	Coins    int64  `json:"coins" binding:"min=-1000000000,max=1000000000" example:"5000"`
	Diamonds int64  `json:"diamonds" binding:"min=-1000000,max=1000000" example:"-10"`
	Note     string `json:"note" binding:"required,min=3,max=255" example:"Bù lỗi mất kim cương"`
}

type ResetRequest struct {
	KeepDiamonds bool   `json:"keepDiamonds"`
	Note         string `json:"note" binding:"required,min=3,max=255"`
}

type BlockRequest struct {
	Reason string `json:"reason" binding:"required,min=3,max=255" example:"Dùng công cụ gian lận"`
}
