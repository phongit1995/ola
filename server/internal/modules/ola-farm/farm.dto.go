package olafarm

import (
	"encoding/json"

	"ola-chat-server/internal/game/games/farm"

	"github.com/google/uuid"
)

const (
	StatusOK       = "ok"
	StatusRejected = "rejected"
	StatusStale    = "stale"

	maxExchangeDiamonds = 99_999
)

type OpenRequest struct {
	CatalogVersion string `json:"catalogVersion" binding:"required,max=32" example:"5d1f0c9a77e2b410"`
}

type ActionsRequest struct {
	CommandID      uuid.UUID     `json:"commandId" binding:"required" example:"7d0f3a8e-2f6b-4c1e-9a55-3a3e1c2b9f10"`
	CatalogVersion string        `json:"catalogVersion" binding:"required,max=32"`
	Epoch          int           `json:"epoch" binding:"required,min=1" example:"1"`
	Revision       int64         `json:"revision" binding:"required,min=1" example:"12"`
	Actions        []farm.Action `json:"actions" binding:"required,min=1,max=50,dive"`
}

type RestartRequest struct {
	CommandID      uuid.UUID `json:"commandId" binding:"required"`
	CatalogVersion string    `json:"catalogVersion" binding:"required,max=32"`
	Epoch          int       `json:"epoch" binding:"required,min=1"`
	Revision       int64     `json:"revision" binding:"required,min=1"`
}

type ExchangeRequest struct {
	OrderID        uuid.UUID `json:"orderId" binding:"required"`
	CatalogVersion string    `json:"catalogVersion" binding:"required,max=32"`
	Diamonds       int       `json:"diamonds" binding:"required,min=1,max=99999" example:"10"`
	Ken            int       `json:"ken" binding:"required,min=1" example:"10000"`
}

type Snapshot struct {
	Epoch      int             `json:"epoch" example:"1"`
	Revision   int64           `json:"revision" example:"13"`
	ServerTime int64           `json:"serverTime" example:"1797840000000"`
	State      json.RawMessage `json:"state" swaggertype:"object"`
}

type OpenResponse struct {
	Snapshot           Snapshot `json:"snapshot"`
	KenExchangeEnabled bool     `json:"kenExchangeEnabled" example:"false"`
}

type CommandResponse struct {
	Status    string   `json:"status" example:"ok" enums:"ok,rejected,stale"`
	Applied   int      `json:"applied" example:"1"`
	ErrorCode string   `json:"errorCode,omitempty" example:"common.needCoins"`
	Snapshot  Snapshot `json:"snapshot"`
}

type ExchangeResponse struct {
	OrderID  uuid.UUID `json:"orderId"`
	Diamonds int       `json:"diamonds" example:"10"`
	Ken      int       `json:"ken" example:"10000"`
	KenAfter int       `json:"kenAfter" example:"45000"`
	Snapshot Snapshot  `json:"snapshot"`
}

type SettleRequest struct {
	CatalogVersion string `json:"catalogVersion" binding:"required,max=32"`
}

type SettleResponse struct {
	Completed bool     `json:"completed" example:"true"`
	Snapshot  Snapshot `json:"snapshot"`
}
