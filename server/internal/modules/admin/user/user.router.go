package adminuser

import (
	"ola-chat-server/internal/middleware"
	"ola-chat-server/internal/utils"
)

type Router struct {
	controller     *Controller
	authMiddleware *middleware.AuthMiddleware
}

func NewRouter(controller *Controller, authMiddleware *middleware.AuthMiddleware) *Router {
	return &Router{controller: controller, authMiddleware: authMiddleware}
}

func (r *Router) Setup(admin *utils.AppGroup) {
	users := admin.Group("/users",
		r.authMiddleware.RequireAdmin(),
	)
	{
		users.GET("", r.controller.ListUsers)
		users.GET("/:id", r.controller.GetUser)
		users.GET("/:id/vips", r.controller.ListUserVips)
		users.GET("/:id/sessions", r.controller.ListUserSessions)
		users.GET("/:id/violations", r.controller.ListUserViolations)
		users.DELETE("/:id/violations", r.controller.ClearUserViolations)
		users.DELETE("/:id/violations/:violationId", r.controller.RevokeUserViolation)
		users.POST("/:id/vips", r.controller.GrantVip)
		users.POST("/:id/vip-days", r.controller.AddVipDays)
		users.PATCH("/:id/status", r.controller.UpdateStatus)
		users.PATCH("/:id/username", r.controller.UpdateUsername)
		users.PATCH("/:id/contact", r.controller.UpdateContact)
		users.PATCH("/:id/password", r.controller.ResetPassword)
		users.DELETE("/:id", r.controller.DeleteUser)
		users.PATCH("/:id/vips/:instanceId", r.controller.UpdateVip)
		users.DELETE("/:id/vips/:instanceId", r.controller.DeleteVip)
	}

	changes := admin.Group("/username-changes",
		r.authMiddleware.RequireAdmin(),
	)
	{
		changes.GET("", r.controller.ListUsernameChanges)
	}
}
