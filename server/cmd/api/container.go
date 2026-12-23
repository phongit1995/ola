package main

import (
	"ola-chat-server/internal/config"
	"ola-chat-server/internal/db"
	domConversation "ola-chat-server/internal/domain/conversation"
	"ola-chat-server/internal/logger"
	"ola-chat-server/internal/middleware"
	"ola-chat-server/internal/modules/admin"
	"ola-chat-server/internal/modules/announcement"
	"ola-chat-server/internal/modules/auth"
	avatarframe "ola-chat-server/internal/modules/avatar-frame"
	"ola-chat-server/internal/modules/call"
	chatbot "ola-chat-server/internal/modules/chat-bot"
	"ola-chat-server/internal/modules/checkin"
	"ola-chat-server/internal/modules/clan"
	contentfilter "ola-chat-server/internal/modules/content-filter"
	"ola-chat-server/internal/modules/conversation"
	"ola-chat-server/internal/modules/egg"
	"ola-chat-server/internal/modules/gift"
	giftcode "ola-chat-server/internal/modules/gift-code"
	"ola-chat-server/internal/modules/health"
	"ola-chat-server/internal/modules/ken"
	"ola-chat-server/internal/modules/kenchest"
	"ola-chat-server/internal/modules/marriage"
	marriagediary "ola-chat-server/internal/modules/marriage-diary"
	"ola-chat-server/internal/modules/me"
	"ola-chat-server/internal/modules/megaphone"
	"ola-chat-server/internal/modules/message"
	minigame "ola-chat-server/internal/modules/mini-game"
	"ola-chat-server/internal/modules/moderation"
	"ola-chat-server/internal/modules/moment"
	"ola-chat-server/internal/modules/notification"
	olafarm "ola-chat-server/internal/modules/ola-farm"
	"ola-chat-server/internal/modules/pen"
	"ola-chat-server/internal/modules/push"
	"ola-chat-server/internal/modules/relationships"
	"ola-chat-server/internal/modules/report"
	"ola-chat-server/internal/modules/room"
	"ola-chat-server/internal/modules/session"
	"ola-chat-server/internal/modules/setting"
	sociallimit "ola-chat-server/internal/modules/social-limit"
	"ola-chat-server/internal/modules/story"
	"ola-chat-server/internal/modules/topup"
	"ola-chat-server/internal/modules/user"
	usersetting "ola-chat-server/internal/modules/user-setting"
	"ola-chat-server/internal/modules/vip"
	"ola-chat-server/internal/modules/wheel"
	"ola-chat-server/internal/services"
	"ola-chat-server/internal/transport/kafka"
	"ola-chat-server/internal/transport/websocket"

	"go.uber.org/dig"
)

func provideConfig() (*config.Config, error) {
	return LoadAPIConfig()
}

func NewContainer(opts ...dig.Option) (*dig.Container, error) {
	c := dig.New(opts...)
	providers := []interface{}{
		provideConfig,
		logger.CreateLogger,
		db.NewPostgresDB,
		db.NewScyllaDB,
		services.NewCacheService,
		services.NewJWTService,
		services.NewS3Service,
		services.NewMailService,
		middleware.NewAuthMiddleware,
		middleware.NewApiGuardMiddleware,
		middleware.NewRateLimitMiddleware,
		CreateServer,
	}

	for _, p := range providers {
		if err := c.Provide(p); err != nil {
			return nil, err
		}
	}

	modules := []func(*dig.Container) error{
		kafka.ProvideProducer,
		domConversation.Provider,
		websocket.Provider,
		auth.Provider,
		setting.Provider,
		admin.Provider,
		session.Provider,
		room.Provider,
		health.Provider,
		user.Provider,
		usersetting.Provider,
		notification.Provider,
		sociallimit.Provider,
		relationships.Provider,
		conversation.Provider,
		message.Provider,
		call.Provider,
		me.Provider,
		clan.Provider,
		vip.Provider,
		avatarframe.Provider,
		ken.Provider,
		egg.Provider,
		wheel.Provider,
		kenchest.Provider,
		gift.Provider,
		contentfilter.Provider,
		megaphone.Provider,
		giftcode.Provider,
		checkin.Provider,
		marriage.Provider,
		marriagediary.Provider,
		pen.Provider,
		minigame.Provider,
		announcement.Provider,
		chatbot.Provider,
		topup.Provider,
		push.Provider,
		story.Provider,
		report.Provider,
		moderation.Provider,
		moment.Provider,
		olafarm.Provider,
	}

	for _, module := range modules {
		if err := module(c); err != nil {
			return nil, err
		}
	}

	return c, nil
}
