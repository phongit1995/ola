package olafarm

import (
	"net/http"

	"ola-chat-server/internal/utils"
)

var (
	ErrFarmDisabled      = utils.NewHTTPErrorWithCode(http.StatusForbidden, "ola farm is not available right now", "FARM_DISABLED")
	ErrFarmBlocked       = utils.NewHTTPErrorWithCode(http.StatusForbidden, "this account cannot play the farm", "FARM_BLOCKED")
	ErrFarmNotOpened     = utils.NewHTTPErrorWithCode(http.StatusConflict, "open the farm first", "FARM_NOT_OPENED")
	ErrFarmCatalog       = utils.NewHTTPErrorWithCode(http.StatusConflict, "this game build is out of date", "FARM_CATALOG_MISMATCH")
	ErrFarmCommandReused = utils.NewHTTPErrorWithCode(http.StatusConflict, "this id was already used for another request", "FARM_COMMAND_REUSED")
	ErrExchangeClosed    = utils.NewHTTPErrorWithCode(http.StatusForbidden, "ken exchange is closed", "FARM_EXCHANGE_CLOSED")
	ErrExchangePrice     = utils.NewHTTPErrorWithCode(http.StatusConflict, "the exchange rate has changed", "FARM_EXCHANGE_PRICE_CHANGED")
	ErrExchangeKenShort  = utils.NewHTTPErrorWithCode(http.StatusBadRequest, "insufficient ken balance", "FARM_EXCHANGE_INSUFFICIENT_KEN")
	ErrExchangeCancelled = utils.NewHTTPErrorWithCode(http.StatusConflict, "this exchange was cancelled", "FARM_EXCHANGE_CANCELLED")
	ErrFarmNotFound      = utils.NewHTTPErrorWithCode(http.StatusNotFound, "người này chưa mở nông trại", "FARM_NOT_FOUND")
	ErrAdminEditEmpty    = utils.NewHTTPErrorWithCode(http.StatusBadRequest, "chưa nhập số xu hoặc kim cương cần đổi", "FARM_ADMIN_EDIT_EMPTY")
	ErrAdminEditNegative = utils.NewHTTPErrorWithCode(http.StatusBadRequest, "nông trại không đủ xu hoặc kim cương để trừ", "FARM_ADMIN_EDIT_NEGATIVE")
	ErrAdminEditRange    = utils.NewHTTPErrorWithCode(http.StatusBadRequest, "số mới vượt giới hạn cho phép", "FARM_ADMIN_EDIT_RANGE")
	ErrSessionRevoked    = utils.NewHTTPError(http.StatusUnauthorized, "session is no longer valid")
)
