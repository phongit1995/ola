package middleware

import (
	"time"

	"github.com/go-redis/redis_rate/v10"
)

type RateLimitPolicy struct {
	Name  string
	Limit redis_rate.Limit
}

func perWindow(requests int, window time.Duration) redis_rate.Limit {
	return redis_rate.Limit{Rate: requests, Period: window, Burst: requests}
}

var (
	PolicyKiss           = RateLimitPolicy{Name: "kiss", Limit: perWindow(3, 2*time.Second)}
	PolicyChatMessage    = RateLimitPolicy{Name: "chat_message", Limit: perWindow(3, 2*time.Second)}
	PolicyRoomMessage    = RateLimitPolicy{Name: "room_message", Limit: perWindow(3, 2*time.Second)}
	PolicyLogin          = RateLimitPolicy{Name: "login", Limit: perWindow(10, time.Minute)}
	PolicyAdminLogin     = RateLimitPolicy{Name: "admin_login", Limit: perWindow(5, time.Minute)}
	PolicyWheelSpin      = RateLimitPolicy{Name: "wheel_spin", Limit: perWindow(1, 3*time.Second)}
	PolicyCallStart      = RateLimitPolicy{Name: "call_start", Limit: perWindow(1, 3*time.Second)}
	PolicyChatBot        = RateLimitPolicy{Name: "chat_bot", Limit: perWindow(10, time.Minute)}
	PolicyReport         = RateLimitPolicy{Name: "report", Limit: perWindow(20, time.Hour)}
	PolicyGiftSend       = RateLimitPolicy{Name: "gift_send", Limit: perWindow(20, time.Minute)}
	PolicyMegaphoneSend  = RateLimitPolicy{Name: "megaphone_send", Limit: perWindow(6, time.Minute)}
	PolicyGiftCodeRedeem = RateLimitPolicy{Name: "gift_code_redeem", Limit: perWindow(10, time.Minute)}
	PolicyCheckin        = RateLimitPolicy{Name: "checkin", Limit: perWindow(20, time.Minute)}

	PolicyFarmActions  = RateLimitPolicy{Name: "farm_actions", Limit: perWindow(180, time.Minute)}
	PolicyFarmExchange = RateLimitPolicy{Name: "farm_exchange", Limit: perWindow(20, time.Minute)}

	PolicyStoryChapter = RateLimitPolicy{Name: "story_chapter", Limit: perWindow(60, time.Minute)}

	PolicyStoryComment     = RateLimitPolicy{Name: "story_comment", Limit: perWindow(6, time.Minute)}
	PolicyStoryCommentLike = RateLimitPolicy{Name: "story_comment_like", Limit: perWindow(30, time.Minute)}

	PolicyMomentCreate  = RateLimitPolicy{Name: "moment_create", Limit: perWindow(6, time.Minute)}
	PolicyMomentSeen    = RateLimitPolicy{Name: "moment_seen", Limit: perWindow(60, time.Minute)}
	PolicyMomentReact   = RateLimitPolicy{Name: "moment_react", Limit: perWindow(60, time.Minute)}
	PolicyMomentComment = RateLimitPolicy{Name: "moment_comment", Limit: perWindow(10, time.Minute)}

	PolicyEmailVerifySend = RateLimitPolicy{Name: "email_verify_send", Limit: perWindow(5, time.Hour)}

	PolicyForgotPasswordSend    = RateLimitPolicy{Name: "forgot_password_send", Limit: perWindow(5, time.Hour)}
	PolicyForgotPasswordConfirm = RateLimitPolicy{Name: "forgot_password_confirm", Limit: perWindow(10, 10*time.Minute)}
)
