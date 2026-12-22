package adminolafarm

import (
	"net/http"
	"time"

	"ola-chat-server/internal/middleware"
	"ola-chat-server/internal/models"
	olafarm "ola-chat-server/internal/modules/ola-farm"
	"ola-chat-server/internal/utils"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

var operationKinds = map[string]bool{
	models.FarmOperationCreate:      true,
	models.FarmOperationActions:     true,
	models.FarmOperationRestart:     true,
	models.FarmOperationExchange:    true,
	models.FarmOperationCancelOrder: true,
	models.FarmOperationAdminEdit:   true,
	models.FarmOperationAdminReset:  true,
}

type Controller struct {
	service *Service
	farms   *olafarm.Service
}

func NewController(service *Service, farms *olafarm.Service) *Controller {
	return &Controller{service: service, farms: farms}
}

func userParam(c *gin.Context) (uuid.UUID, error) {
	return utils.ParseUUIDParam(c, "userId", "invalid user id")
}

func adminOf(c *gin.Context) (uuid.UUID, error) {
	adminID, ok := middleware.GetAdminID(c)
	if !ok {
		return uuid.Nil, utils.NewHTTPError(http.StatusUnauthorized, "unauthorized")
	}
	return adminID, nil
}

// @Summary      Danh sách nông trại (admin)
// @Tags         admin-ola-farm
// @Produce      json
// @Security     BearerAuth
// @Param        q query string false "Username, tên hoặc id người dùng"
// @Param        blocked query bool false "Lọc nông trại bị chặn"
// @Param        sort query string false "lastPlayed|level|coins|diamonds|kenSpent|created"
// @Param        limit query int false "Page size"
// @Param        offset query int false "Offset"
// @Success      200  {object}  utils.Response[utils.Page[FarmListItem]]
// @Router       /admin/ola-farm/farms [get]
func (ctrl *Controller) ListFarms(c *gin.Context) (interface{}, error) {
	filter := FarmListFilter{Query: c.Query("q"), Blocked: utils.ParseOptionalBool(c, "blocked"), Sort: c.Query("sort")}
	return ctrl.service.ListFarms(c.Request.Context(), filter, utils.ParseLimit(c, 20, 100), utils.ParseOffset(c))
}

// @Summary      Chi tiết nông trại của một người (admin)
// @Tags         admin-ola-farm
// @Produce      json
// @Security     BearerAuth
// @Param        userId path string true "User id"
// @Success      200  {object}  utils.Response[FarmDetail]
// @Router       /admin/ola-farm/farms/{userId} [get]
func (ctrl *Controller) GetFarm(c *gin.Context) (interface{}, error) {
	userID, err := userParam(c)
	if err != nil {
		return nil, err
	}
	return ctrl.service.Detail(c.Request.Context(), userID)
}

// @Summary      Lịch sử thao tác nông trại (admin)
// @Tags         admin-ola-farm
// @Produce      json
// @Security     BearerAuth
// @Param        userId path string true "User id"
// @Param        kind query string false "create|actions|restart|exchange|cancel_order|admin_edit|admin_reset"
// @Param        limit query int false "Page size"
// @Param        offset query int false "Offset"
// @Success      200  {object}  utils.Response[utils.Page[OperationItem]]
// @Router       /admin/ola-farm/farms/{userId}/operations [get]
func (ctrl *Controller) ListOperations(c *gin.Context) (interface{}, error) {
	userID, err := userParam(c)
	if err != nil {
		return nil, err
	}
	kind := c.Query("kind")
	if kind != "" && !operationKinds[kind] {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid kind")
	}
	return ctrl.service.Operations(c.Request.Context(), userID, kind, utils.ParseLimit(c, 20, 100), utils.ParseOffset(c))
}

// @Summary      Lịch sử đổi KEN sang kim cương của một người (admin)
// @Tags         admin-ola-farm
// @Produce      json
// @Security     BearerAuth
// @Param        userId path string true "User id"
// @Param        limit query int false "Page size"
// @Param        offset query int false "Offset"
// @Success      200  {object}  utils.Response[utils.Page[ExchangeItem]]
// @Router       /admin/ola-farm/farms/{userId}/exchanges [get]
func (ctrl *Controller) ListExchanges(c *gin.Context) (interface{}, error) {
	userID, err := userParam(c)
	if err != nil {
		return nil, err
	}
	return ctrl.service.Exchanges(c.Request.Context(), userID, utils.ParseLimit(c, 20, 100), utils.ParseOffset(c))
}

// @Summary      Thống kê nông trại (admin)
// @Tags         admin-ola-farm
// @Produce      json
// @Security     BearerAuth
// @Param        from query string true "Từ thời gian (RFC3339)"
// @Param        to query string true "Đến thời gian (RFC3339)"
// @Success      200  {object}  utils.Response[StatsResponse]
// @Router       /admin/ola-farm/stats [get]
func (ctrl *Controller) GetStats(c *gin.Context) (interface{}, error) {
	from, to, err := utils.ParseTimeRange(c)
	if err != nil {
		return nil, err
	}
	if from == nil || to == nil {
		now := time.Now()
		start := now.AddDate(0, 0, -30)
		from, to = &start, &now
	}
	return ctrl.service.Stats(c.Request.Context(), *from, *to)
}

// @Summary      Cộng/trừ xu, kim cương của một nông trại (admin)
// @Tags         admin-ola-farm
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        userId path string true "User id"
// @Param        request body AdjustRequest true "Số cộng (dương) hoặc trừ (âm) và lý do"
// @Success      200  {object}  utils.Response[FarmDetail]
// @Router       /admin/ola-farm/farms/{userId}/adjust [post]
func (ctrl *Controller) Adjust(c *gin.Context) (interface{}, error) {
	adminID, err := adminOf(c)
	if err != nil {
		return nil, err
	}
	userID, err := userParam(c)
	if err != nil {
		return nil, err
	}
	req, err := utils.BindJSON[AdjustRequest](c)
	if err != nil {
		return nil, err
	}
	edit := olafarm.AdminEdit{Coins: req.Coins, Diamonds: req.Diamonds, Note: req.Note}
	if err := ctrl.farms.AdminAdjust(c.Request.Context(), adminID, userID, edit); err != nil {
		return nil, err
	}
	return ctrl.service.Detail(c.Request.Context(), userID)
}

// @Summary      Đặt lại nông trại của một người (admin)
// @Tags         admin-ola-farm
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        userId path string true "User id"
// @Param        request body ResetRequest true "Giữ kim cương hay không và lý do"
// @Success      200  {object}  utils.Response[FarmDetail]
// @Router       /admin/ola-farm/farms/{userId}/reset [post]
func (ctrl *Controller) Reset(c *gin.Context) (interface{}, error) {
	adminID, err := adminOf(c)
	if err != nil {
		return nil, err
	}
	userID, err := userParam(c)
	if err != nil {
		return nil, err
	}
	req, err := utils.BindJSON[ResetRequest](c)
	if err != nil {
		return nil, err
	}
	if err := ctrl.farms.AdminReset(c.Request.Context(), adminID, userID, req.KeepDiamonds, req.Note); err != nil {
		return nil, err
	}
	return ctrl.service.Detail(c.Request.Context(), userID)
}

// @Summary      Chặn một người chơi nông trại (admin)
// @Tags         admin-ola-farm
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        userId path string true "User id"
// @Param        request body BlockRequest true "Lý do"
// @Success      200  {object}  utils.Response[FarmDetail]
// @Router       /admin/ola-farm/farms/{userId}/block [post]
func (ctrl *Controller) Block(c *gin.Context) (interface{}, error) {
	userID, err := userParam(c)
	if err != nil {
		return nil, err
	}
	req, err := utils.BindJSON[BlockRequest](c)
	if err != nil {
		return nil, err
	}
	if err := ctrl.farms.AdminBlock(c.Request.Context(), userID, &req.Reason); err != nil {
		return nil, err
	}
	return ctrl.service.Detail(c.Request.Context(), userID)
}

// @Summary      Bỏ chặn một người chơi nông trại (admin)
// @Tags         admin-ola-farm
// @Produce      json
// @Security     BearerAuth
// @Param        userId path string true "User id"
// @Success      200  {object}  utils.Response[FarmDetail]
// @Router       /admin/ola-farm/farms/{userId}/block [delete]
func (ctrl *Controller) Unblock(c *gin.Context) (interface{}, error) {
	userID, err := userParam(c)
	if err != nil {
		return nil, err
	}
	if err := ctrl.farms.AdminBlock(c.Request.Context(), userID, nil); err != nil {
		return nil, err
	}
	return ctrl.service.Detail(c.Request.Context(), userID)
}
