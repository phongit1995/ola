package olafarm

import (
	"net/http"

	"ola-chat-server/internal/utils"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

const maxRequestBytes = 64 << 10

type Controller struct {
	service *Service
}

func NewController(service *Service) *Controller {
	return &Controller{service: service}
}

func handle[Req, Resp any](c *gin.Context, run func(userID uuid.UUID, req *Req) (*Resp, error)) (interface{}, error) {
	userID, err := utils.RequireUserID(c)
	if err != nil {
		return nil, err
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxRequestBytes)
	req, err := utils.BindJSON[Req](c)
	if err != nil {
		return nil, err
	}
	resp, err := run(userID, req)
	if err != nil {
		return nil, utils.ServiceError(err)
	}
	return resp, nil
}

// @Summary      Mở nông trại của người gọi
// @Description  Tạo nông trại mới nếu tài khoản chưa có. snapshot.state là trạng thái đã tính tới serverTime.
// @Tags         ola-farm
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        request body OpenRequest true "Game build"
// @Success      200  {object}  utils.BaseResponse[OpenResponse]
// @Failure      403  {object}  utils.APIError "FARM_DISABLED"
// @Failure      409  {object}  utils.APIError "FARM_CATALOG_MISMATCH"
// @Router       /ola-farm/open [post]
func (ctrl *Controller) Open(c *gin.Context) (interface{}, error) {
	return handle(c, func(userID uuid.UUID, req *OpenRequest) (*OpenResponse, error) {
		return ctrl.service.Open(c.Request.Context(), userID, req.CatalogVersion)
	})
}

// @Summary      Thực hiện các thao tác trong nông trại
// @Description  Chạy lần lượt, dừng ở thao tác đầu tiên không hợp lệ (status=rejected, applied là số thao tác đã nhận). status=stale khi nông trại đã được chơi ở nơi khác: không áp dụng gì, dùng snapshot mới. Gửi lại đúng commandId và nội dung thì trả kết quả cũ, không chạy hai lần.
// @Tags         ola-farm
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        request body ActionsRequest true "Actions"
// @Success      200  {object}  utils.BaseResponse[CommandResponse]
// @Failure      403  {object}  utils.APIError "FARM_DISABLED"
// @Failure      409  {object}  utils.APIError "FARM_CATALOG_MISMATCH, FARM_NOT_OPENED, FARM_COMMAND_REUSED"
// @Router       /ola-farm/actions [post]
func (ctrl *Controller) Actions(c *gin.Context) (interface{}, error) {
	return handle(c, func(userID uuid.UUID, req *ActionsRequest) (*CommandResponse, error) {
		return ctrl.service.Actions(c.Request.Context(), userID, req)
	})
}

// @Summary      Chơi lại nông trại từ đầu
// @Description  Giữ số kim cương và mốc thưởng level hiện có; mọi thứ khác về như nông trại mới.
// @Tags         ola-farm
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        request body RestartRequest true "Restart"
// @Success      200  {object}  utils.BaseResponse[CommandResponse]
// @Router       /ola-farm/restart [post]
func (ctrl *Controller) Restart(c *gin.Context) (interface{}, error) {
	return handle(c, func(userID uuid.UUID, req *RestartRequest) (*CommandResponse, error) {
		return ctrl.service.Restart(c.Request.Context(), userID, req)
	})
}

// @Summary      Đổi KEN lấy kim cương
// @Description  Trừ KEN và cộng kim cương trong cùng một giao dịch. orderId sinh một lần cho mỗi đơn; gửi lại cùng orderId thì trả kết quả cũ, không trừ thêm.
// @Tags         ola-farm
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        request body ExchangeRequest true "Exchange"
// @Success      200  {object}  utils.BaseResponse[ExchangeResponse]
// @Failure      400  {object}  utils.APIError "FARM_EXCHANGE_INSUFFICIENT_KEN"
// @Failure      403  {object}  utils.APIError "FARM_DISABLED, FARM_EXCHANGE_CLOSED"
// @Failure      409  {object}  utils.APIError "FARM_CATALOG_MISMATCH, FARM_EXCHANGE_PRICE_CHANGED, FARM_COMMAND_REUSED"
// @Router       /ola-farm/exchanges [post]
func (ctrl *Controller) Exchange(c *gin.Context) (interface{}, error) {
	return handle(c, func(userID uuid.UUID, req *ExchangeRequest) (*ExchangeResponse, error) {
		sessionID, _ := c.Value("session_id").(uuid.UUID)
		return ctrl.service.Exchange(c.Request.Context(), userID, sessionID, req)
	})
}

// @Summary      Chốt một đơn đổi KEN chưa rõ kết quả
// @Description  Đơn đã xong thì trả completed=true. Chưa xong thì huỷ hẳn mã đơn đó để không thể trừ KEN về sau.
// @Tags         ola-farm
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        orderId path string true "Order ID"
// @Param        request body SettleRequest true "Mã chỉ số game"
// @Success      200  {object}  utils.BaseResponse[SettleResponse]
// @Failure      409  {object}  utils.APIError "FARM_NOT_OPENED, FARM_CATALOG_MISMATCH"
// @Router       /ola-farm/exchanges/{orderId}/settle [post]
func (ctrl *Controller) SettleExchange(c *gin.Context) (interface{}, error) {
	orderID, err := utils.ParseUUIDParam(c, "orderId", "order id")
	if err != nil {
		return nil, err
	}
	return handle(c, func(userID uuid.UUID, req *SettleRequest) (*SettleResponse, error) {
		return ctrl.service.SettleExchange(c.Request.Context(), userID, orderID, req.CatalogVersion)
	})
}
