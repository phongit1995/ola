package olafarm

import (
	"ola-chat-server/internal/middleware"
	"ola-chat-server/internal/utils"
)

type Router struct {
	controller     *Controller
	authMiddleware *middleware.AuthMiddleware
	rateLimit      *middleware.RateLimitMiddleware
}

func NewRouter(controller *Controller, authMiddleware *middleware.AuthMiddleware, rateLimit *middleware.RateLimitMiddleware) *Router {
	return &Router{controller: controller, authMiddleware: authMiddleware, rateLimit: rateLimit}
}

func (r *Router) Setup(api *utils.AppGroup) {
	group := api.Group("/ola-farm", r.authMiddleware.RequireAuth())
	{
		group.POST("/open", r.rateLimit.LimitPolicy(middleware.PolicyFarmActions), r.controller.Open)
		group.POST("/actions", r.rateLimit.LimitPolicy(middleware.PolicyFarmActions), r.controller.Actions)
		group.POST("/restart", r.rateLimit.LimitPolicy(middleware.PolicyFarmExchange), r.controller.Restart)
		group.POST("/exchanges", r.rateLimit.LimitPolicy(middleware.PolicyFarmExchange), r.controller.Exchange)
		group.POST("/exchanges/:orderId/settle", r.rateLimit.LimitPolicy(middleware.PolicyFarmExchange), r.controller.SettleExchange)
	}
}
