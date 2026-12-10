package adminuser

import (
	"net/http"
	"strings"
	"time"

	"ola-chat-server/internal/middleware"
	"ola-chat-server/internal/models"
	"ola-chat-server/internal/utils"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

type Controller struct {
	service *Service
	logger  *zap.SugaredLogger
}

func NewController(service *Service, logger *zap.SugaredLogger) *Controller {
	return &Controller{service: service, logger: logger.Named("[admin_user_controller]")}
}

// @Summary      List users
// @Description  List users with pagination and optional search (admin only)
// @Tags         admin-user
// @Produce      json
// @Security     BearerAuth
// @Param        q        query string false "Search by username/full name/email"
// @Param        isActive query bool   false "Filter by status (true=active, false=banned)"
// @Param        gender   query string false "Filter by gender (male, female, other)"
// @Param        vip      query bool   false "Filter VIP (true=vip, false=non-vip)"
// @Param        includeDeleted query bool false "Include soft-deleted users (default true; pass false to hide)"
// @Param        sortBy   query string false "Sort field (createdAt, lastLoginAt, followerCount, username, ken)"
// @Param        sortDir  query string false "Sort direction (asc, desc)"
// @Param        limit    query int    false "Page size (default 20, max 100)"
// @Param        offset   query int    false "Offset (default 0)"
// @Success      200  {object}  utils.BaseResponse[ListUsersResponse]
// @Failure      401  {object}  utils.APIError
// @Failure      403  {object}  utils.APIError
// @Router       /admin/users [get]
func (ctrl *Controller) ListUsers(c *gin.Context) (interface{}, error) {
	filter := ListFilter{
		Query:          c.Query("q"),
		IP:             c.Query("ip"),
		IsActive:       utils.ParseOptionalBool(c, "isActive"),
		Gender:         parseGenderQuery(c.Query("gender")),
		Vip:            utils.ParseOptionalBool(c, "vip"),
		EmailVerified:  utils.ParseOptionalBool(c, "emailVerified"),
		IncludeDeleted: c.Query("includeDeleted") != "false",
		SortBy:         c.Query("sortBy"),
		SortDir:        c.Query("sortDir"),
		Limit:          utils.ParseLimit(c, 20, 100),
		Offset:         utils.ParseOffset(c),
	}

	resp, err := ctrl.service.List(filter)
	if err != nil {
		return nil, utils.ServiceError(err)
	}
	return resp, nil
}

func parseGenderQuery(v string) string {
	switch v {
	case "male", "female", "other":
		return v
	default:
		return ""
	}
}

// @Summary      Get user detail
// @Description  Get a single user by id (admin only)
// @Tags         admin-user
// @Produce      json
// @Security     BearerAuth
// @Param        id path string true "User ID"
// @Success      200  {object}  utils.BaseResponse[UserDetail]
// @Failure      401  {object}  utils.APIError
// @Failure      403  {object}  utils.APIError
// @Failure      404  {object}  utils.APIError
// @Router       /admin/users/{id} [get]
func (ctrl *Controller) GetUser(c *gin.Context) (interface{}, error) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid user id")
	}

	resp, err := ctrl.service.GetByID(id)
	if err != nil {
		return nil, utils.ServiceError(err)
	}
	return resp, nil
}

// @Summary      List owned VIP icons
// @Description  List all VIP icons a user currently owns (admin only)
// @Tags         admin-user
// @Produce      json
// @Security     BearerAuth
// @Param        id     path  string true  "User ID"
// @Param        limit  query int    false "Page size (default 60, max 200)"
// @Param        offset query int    false "Offset (default 0)"
// @Success      200  {object}  utils.BaseResponse[VipIconListResponse]
// @Failure      401  {object}  utils.APIError
// @Failure      403  {object}  utils.APIError
// @Failure      404  {object}  utils.APIError
// @Router       /admin/users/{id}/vips [get]
func (ctrl *Controller) ListUserVips(c *gin.Context) (interface{}, error) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid user id")
	}

	resp, err := ctrl.service.ListVips(id, utils.ParseLimit(c, 60, 200), utils.ParseOffset(c))
	if err != nil {
		return nil, utils.ServiceError(err)
	}
	return resp, nil
}

// @Summary      List user login sessions
// @Description  List a user's login sessions/devices, including revoked ones (admin only)
// @Tags         admin-user
// @Produce      json
// @Security     BearerAuth
// @Param        id     path  string true  "User ID"
// @Param        limit  query int    false "Page size (default 20, max 100)"
// @Param        offset query int    false "Offset (default 0)"
// @Success      200  {object}  utils.BaseResponse[SessionListResponse]
// @Failure      401  {object}  utils.APIError
// @Failure      403  {object}  utils.APIError
// @Failure      404  {object}  utils.APIError
// @Router       /admin/users/{id}/sessions [get]
func (ctrl *Controller) ListUserSessions(c *gin.Context) (interface{}, error) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid user id")
	}

	resp, err := ctrl.service.ListSessions(id, utils.ParseLimit(c, 20, 100), utils.ParseOffset(c))
	if err != nil {
		return nil, utils.ServiceError(err)
	}
	return resp, nil
}

// @Summary      List user violations
// @Description  Violation history and active points of a user (admin only)
// @Tags         admin-user
// @Produce      json
// @Security     BearerAuth
// @Param        id   path string true "User ID"
// @Success      200  {object}  utils.BaseResponse[ViolationSummary]
// @Failure      401  {object}  utils.APIError
// @Failure      404  {object}  utils.APIError
// @Router       /admin/users/{id}/violations [get]
func (ctrl *Controller) ListUserViolations(c *gin.Context) (interface{}, error) {
	id, err := utils.ParseUUIDParam(c, "id", "invalid user id")
	if err != nil {
		return nil, err
	}
	resp, err := ctrl.service.Violations(id)
	if err != nil {
		return nil, utils.ServiceError(err)
	}
	return resp, nil
}

// @Summary      Revoke a user violation
// @Description  Stop counting a violation; does not unlock the account (admin only)
// @Tags         admin-user
// @Produce      json
// @Security     BearerAuth
// @Param        id          path string true "User ID"
// @Param        violationId path string true "Violation ID"
// @Success      200  {object}  utils.BaseResponse[ViolationSummary]
// @Failure      401  {object}  utils.APIError
// @Failure      404  {object}  utils.APIError
// @Router       /admin/users/{id}/violations/{violationId} [delete]
func (ctrl *Controller) RevokeUserViolation(c *gin.Context) (interface{}, error) {
	adminID, ok := middleware.GetAdminID(c)
	if !ok {
		return nil, utils.NewHTTPError(http.StatusUnauthorized, "unauthorized")
	}
	id, err := utils.ParseUUIDParam(c, "id", "invalid user id")
	if err != nil {
		return nil, err
	}
	violationID, err := utils.ParseUUIDParam(c, "violationId", "invalid violation id")
	if err != nil {
		return nil, err
	}
	resp, err := ctrl.service.RevokeViolation(adminID, id, violationID)
	if err != nil {
		return nil, utils.ServiceError(err)
	}
	return resp, nil
}

// @Summary      Clear user violation points
// @Description  Revoke every violation still counting points; does not unlock the account (admin only)
// @Tags         admin-user
// @Produce      json
// @Security     BearerAuth
// @Param        id   path string true "User ID"
// @Success      200  {object}  utils.BaseResponse[ViolationSummary]
// @Failure      401  {object}  utils.APIError
// @Failure      404  {object}  utils.APIError
// @Router       /admin/users/{id}/violations [delete]
func (ctrl *Controller) ClearUserViolations(c *gin.Context) (interface{}, error) {
	adminID, ok := middleware.GetAdminID(c)
	if !ok {
		return nil, utils.NewHTTPError(http.StatusUnauthorized, "unauthorized")
	}
	id, err := utils.ParseUUIDParam(c, "id", "invalid user id")
	if err != nil {
		return nil, err
	}
	resp, err := ctrl.service.ClearViolations(adminID, id)
	if err != nil {
		return nil, utils.ServiceError(err)
	}
	return resp, nil
}

// @Summary      Grant VIP icon
// @Description  Grant a VIP icon to a user's collection (admin only)
// @Tags         admin-user
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id      path string          true "User ID"
// @Param        request body GrantVipRequest true "VIP grant request"
// @Success      200  {object}  utils.BaseResponse[VipIconItem]
// @Failure      400  {object}  utils.APIError
// @Failure      401  {object}  utils.APIError
// @Failure      403  {object}  utils.APIError
// @Failure      404  {object}  utils.APIError
// @Router       /admin/users/{id}/vips [post]
func (ctrl *Controller) GrantVip(c *gin.Context) (interface{}, error) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid user id")
	}

	req, err := utils.BindJSON[GrantVipRequest](c)
	if err != nil {
		return nil, err
	}

	grant := models.ItemGrant{Locked: req.Locked, Duration: time.Duration(req.ExpiresInDays) * 24 * time.Hour}
	resp, err := ctrl.service.GrantVip(id, req.VipTypeID, grant)
	if err != nil {
		return nil, utils.ServiceError(err)
	}
	return resp, nil
}

// @Summary Sửa hạn và khoá của một VIP trong kho user
// @Tags admin-users
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string true "User ID"
// @Param instanceId path string true "Instance ID"
// @Param request body UpdateVipRequest true "expiresAt null = vĩnh viễn"
// @Success 200 {object} VipIconItem
// @Router /admin/users/{id}/vips/{instanceId} [patch]
func (ctrl *Controller) UpdateVip(c *gin.Context) (interface{}, error) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid user id")
	}
	instanceID, err := uuid.Parse(c.Param("instanceId"))
	if err != nil {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid instance id")
	}
	req, err := utils.BindJSON[UpdateVipRequest](c)
	if err != nil {
		return nil, err
	}
	resp, err := ctrl.service.UpdateVip(id, instanceID, req.Locked, req.ExpiresAt)
	if err != nil {
		return nil, utils.ServiceError(err)
	}
	return resp, nil
}

// @Summary      Xoá VIP icon khỏi kho của user
// @Description  Admin xoá một VIP icon khỏi kho của user. Xoá được cả icon đang khoá; nếu icon đó đang được đeo thì gỡ luôn VIP đang dùng.
// @Tags         admin-user
// @Produce      json
// @Security     BearerAuth
// @Param        id         path string true "User ID"
// @Param        instanceId path string true "VIP instance ID"
// @Success      200  {object}  utils.BaseResponse[map[string]string]
// @Failure      400  {object}  utils.APIError
// @Failure      401  {object}  utils.APIError
// @Failure      403  {object}  utils.APIError
// @Failure      404  {object}  utils.APIError
// @Router       /admin/users/{id}/vips/{instanceId} [delete]
func (ctrl *Controller) DeleteVip(c *gin.Context) (interface{}, error) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid user id")
	}

	instanceID, err := uuid.Parse(c.Param("instanceId"))
	if err != nil {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid vip instance id")
	}

	if err := ctrl.service.DeleteVip(id, instanceID); err != nil {
		return nil, utils.ServiceError(err)
	}
	return map[string]string{"message": "vip deleted"}, nil
}

// @Summary      Cộng / trừ ngày VIP cho user
// @Tags         admin-user
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id      path string             true "User ID"
// @Param        request body AddVipDaysRequest   true "Số ngày VIP cần cộng/trừ (action: add|subtract)"
// @Success      200  {object}  utils.BaseResponse[AddVipDaysResponse]
// @Router       /admin/users/{id}/vip-days [post]
func (ctrl *Controller) AddVipDays(c *gin.Context) (interface{}, error) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid user id")
	}

	req, err := utils.BindJSON[AddVipDaysRequest](c)
	if err != nil {
		return nil, err
	}

	resp, err := ctrl.service.AddVipDays(id, req.Action, req.Days)
	if err != nil {
		return nil, utils.ServiceError(err)
	}
	return resp, nil
}

// @Summary      Ban/unban user
// @Description  Enable or disable a user account (admin only)
// @Tags         admin-user
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id      path string              true "User ID"
// @Param        request body UpdateStatusRequest true "Status Request"
// @Success      200  {object}  utils.BaseResponse[UserDetail]
// @Failure      400  {object}  utils.APIError
// @Failure      401  {object}  utils.APIError
// @Failure      403  {object}  utils.APIError
// @Failure      404  {object}  utils.APIError
// @Router       /admin/users/{id}/status [patch]
func (ctrl *Controller) UpdateStatus(c *gin.Context) (interface{}, error) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid user id")
	}

	req, err := utils.BindJSON[UpdateStatusRequest](c)
	if err != nil {
		return nil, err
	}

	resp, err := ctrl.service.SetStatus(id, *req.IsActive)
	if err != nil {
		return nil, utils.ServiceError(err)
	}
	return resp, nil
}

// @Summary      Update username
// @Description  Change a user's username (admin only)
// @Tags         admin-user
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id      path string                true "User ID"
// @Param        request body UpdateUsernameRequest true "Username Request"
// @Success      200  {object}  utils.BaseResponse[UserDetail]
// @Failure      400  {object}  utils.APIError
// @Failure      401  {object}  utils.APIError
// @Failure      403  {object}  utils.APIError
// @Failure      404  {object}  utils.APIError
// @Failure      409  {object}  utils.APIError
// @Router       /admin/users/{id}/username [patch]
func (ctrl *Controller) UpdateUsername(c *gin.Context) (interface{}, error) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid user id")
	}

	req, err := utils.BindJSON[UpdateUsernameRequest](c)
	if err != nil {
		return nil, err
	}

	adminID, ok := middleware.GetAdminID(c)
	if !ok {
		return nil, utils.NewHTTPError(http.StatusUnauthorized, "unauthorized")
	}

	resp, err := ctrl.service.UpdateUsername(id, req.Username, adminID)
	if err != nil {
		return nil, utils.ServiceError(err)
	}
	return resp, nil
}

// @Summary      Update user contact
// @Description  Change a user's email, phone and date of birth; a saved email is marked verified (admin only)
// @Tags         admin-user
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id      path string               true "User ID"
// @Param        request body UpdateContactRequest true "Contact Request"
// @Success      200  {object}  utils.BaseResponse[UserDetail]
// @Failure      400  {object}  utils.APIError
// @Failure      401  {object}  utils.APIError
// @Failure      403  {object}  utils.APIError
// @Failure      404  {object}  utils.APIError
// @Failure      409  {object}  utils.APIError
// @Router       /admin/users/{id}/contact [patch]
func (ctrl *Controller) UpdateContact(c *gin.Context) (interface{}, error) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid user id")
	}

	req, err := utils.BindJSON[UpdateContactRequest](c)
	if err != nil {
		return nil, err
	}

	adminID, ok := middleware.GetAdminID(c)
	if !ok {
		return nil, utils.NewHTTPError(http.StatusUnauthorized, "unauthorized")
	}

	resp, err := ctrl.service.UpdateContact(id, req, adminID)
	if err != nil {
		return nil, utils.ServiceError(err)
	}
	return resp, nil
}

// @Summary      Reset user password
// @Description  Set a new password for a user (admin only)
// @Tags         admin-user
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id      path string               true "User ID"
// @Param        request body ResetPasswordRequest true "Password Request"
// @Success      200  {object}  map[string]string
// @Failure      400  {object}  utils.APIError
// @Failure      401  {object}  utils.APIError
// @Failure      403  {object}  utils.APIError
// @Failure      404  {object}  utils.APIError
// @Router       /admin/users/{id}/password [patch]
func (ctrl *Controller) ResetPassword(c *gin.Context) (interface{}, error) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid user id")
	}

	req, err := utils.BindJSON[ResetPasswordRequest](c)
	if err != nil {
		return nil, err
	}

	if err := ctrl.service.ResetPassword(id, req.Password); err != nil {
		return nil, utils.ServiceError(err)
	}
	return map[string]string{"message": "password updated"}, nil
}

// @Summary      Delete user
// @Description  Soft-delete a user account (admin only)
// @Tags         admin-user
// @Produce      json
// @Security     BearerAuth
// @Param        id path string true "User ID"
// @Success      200  {object}  map[string]string
// @Failure      401  {object}  utils.APIError
// @Failure      403  {object}  utils.APIError
// @Failure      404  {object}  utils.APIError
// @Router       /admin/users/{id} [delete]
func (ctrl *Controller) DeleteUser(c *gin.Context) (interface{}, error) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid user id")
	}

	if err := ctrl.service.Delete(id); err != nil {
		return nil, utils.ServiceError(err)
	}
	return map[string]string{"message": "user deleted"}, nil
}

// @Summary      Lịch sử đổi nickname
// @Description  Danh sách các lần đổi username, gồm cả user tự đổi (mất Ken) và admin đổi hộ
// @Tags         admin-user
// @Produce      json
// @Security     BearerAuth
// @Param        userId    query string false "Lọc theo user"
// @Param        q         query string false "Tìm theo username (cũ, mới hoặc hiện tại)"
// @Param        actorType query string false "Người thực hiện (user | admin)"
// @Param        from      query string false "Từ thời gian (RFC3339)"
// @Param        to        query string false "Đến thời gian (RFC3339)"
// @Param        limit     query int    false "Page size"
// @Param        offset    query int    false "Offset"
// @Success      200  {object}  utils.BaseResponse[UsernameChangeListResponse]
// @Failure      401  {object}  utils.APIError
// @Failure      403  {object}  utils.APIError
// @Router       /admin/username-changes [get]
func (ctrl *Controller) ListUsernameChanges(c *gin.Context) (interface{}, error) {
	f := UsernameChangeFilter{
		Username:  strings.TrimSpace(c.Query("q")),
		ActorType: c.Query("actorType"),
		Limit:     utils.ParseLimit(c, 20, 100),
		Offset:    utils.ParseOffset(c),
	}
	if f.ActorType != "" && f.ActorType != "user" && f.ActorType != "admin" {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid actor type")
	}
	if raw := c.Query("userId"); raw != "" {
		id, err := uuid.Parse(raw)
		if err != nil {
			return nil, utils.NewHTTPError(http.StatusBadRequest, "invalid user id")
		}
		f.UserID = &id
	}
	from, to, err := utils.ParseTimeRange(c)
	if err != nil {
		return nil, err
	}
	f.From, f.To = from, to

	resp, err := ctrl.service.ListUsernameChanges(f)
	if err != nil {
		return nil, utils.ServiceError(err)
	}
	return resp, nil
}
