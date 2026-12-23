package adminolafarm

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
	g := admin.Group("/ola-farm", r.authMiddleware.RequireAdmin())
	{
		g.GET("/stats", r.controller.GetStats)
		g.GET("/farms", r.controller.ListFarms)
		g.GET("/farms/:userId", r.controller.GetFarm)
		g.GET("/farms/:userId/operations", r.controller.ListOperations)
		g.GET("/farms/:userId/exchanges", r.controller.ListExchanges)
		g.POST("/farms/:userId/adjust", r.controller.Adjust)
		g.POST("/farms/:userId/reset", r.controller.Reset)
		g.POST("/farms/:userId/block", r.controller.Block)
		g.DELETE("/farms/:userId/block", r.controller.Unblock)
	}
}
