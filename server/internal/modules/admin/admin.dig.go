package admin

import (
	adminanalytics "ola-chat-server/internal/modules/admin/analytics"
	adminannouncement "ola-chat-server/internal/modules/admin/announcement"
	adminaudit "ola-chat-server/internal/modules/admin/audit"
	adminauth "ola-chat-server/internal/modules/admin/auth"
	adminavatarframe "ola-chat-server/internal/modules/admin/avatar-frame"
	admincheckin "ola-chat-server/internal/modules/admin/checkin"
	adminclan "ola-chat-server/internal/modules/admin/clan"
	adminconversation "ola-chat-server/internal/modules/admin/conversation"
	admindashboard "ola-chat-server/internal/modules/admin/dashboard"
	adminegg "ola-chat-server/internal/modules/admin/egg"
	admingamematch "ola-chat-server/internal/modules/admin/game-match"
	admingift "ola-chat-server/internal/modules/admin/gift"
	admingiftcode "ola-chat-server/internal/modules/admin/gift-code"
	adminken "ola-chat-server/internal/modules/admin/ken"
	adminkenchest "ola-chat-server/internal/modules/admin/kenchest"
	adminmarriage "ola-chat-server/internal/modules/admin/marriage"
	adminme "ola-chat-server/internal/modules/admin/me"
	adminmegaphone "ola-chat-server/internal/modules/admin/megaphone"
	adminminigame "ola-chat-server/internal/modules/admin/mini-game"
	adminmoment "ola-chat-server/internal/modules/admin/moment"
	adminolafarm "ola-chat-server/internal/modules/admin/ola-farm"
	adminpen "ola-chat-server/internal/modules/admin/pen"
	adminpushcampaign "ola-chat-server/internal/modules/admin/push-campaign"
	adminrelationship "ola-chat-server/internal/modules/admin/relationship"
	adminreport "ola-chat-server/internal/modules/admin/report"
	adminroom "ola-chat-server/internal/modules/admin/room"
	adminsetting "ola-chat-server/internal/modules/admin/setting"
	adminstory "ola-chat-server/internal/modules/admin/story"
	admintopup "ola-chat-server/internal/modules/admin/topup"
	adminupload "ola-chat-server/internal/modules/admin/upload"
	adminuser "ola-chat-server/internal/modules/admin/user"
	adminvip "ola-chat-server/internal/modules/admin/vip"
	adminwheel "ola-chat-server/internal/modules/admin/wheel"
	adminwordchain "ola-chat-server/internal/modules/admin/wordchain"

	"go.uber.org/dig"
)

func Provider(c *dig.Container) error {
	modules := []func(*dig.Container) error{
		adminaudit.Provider,
		admindashboard.Provider,
		adminanalytics.Provider,
		adminauth.Provider,
		adminuser.Provider,
		adminme.Provider,
		adminmoment.Provider,
		adminroom.Provider,
		adminclan.Provider,
		adminupload.Provider,
		adminvip.Provider,
		adminavatarframe.Provider,
		admingiftcode.Provider,
		admincheckin.Provider,
		adminegg.Provider,
		adminwheel.Provider,
		adminken.Provider,
		adminkenchest.Provider,
		admingift.Provider,
		adminmegaphone.Provider,
		adminpen.Provider,
		admingamematch.Provider,
		adminmarriage.Provider,
		adminrelationship.Provider,
		adminsetting.Provider,
		adminminigame.Provider,
		adminolafarm.Provider,
		adminannouncement.Provider,
		admintopup.Provider,
		adminwordchain.Provider,
		adminstory.Provider,
		adminreport.Provider,
		adminpushcampaign.Provider,
		adminconversation.Provider,
	}

	for _, module := range modules {
		if err := module(c); err != nil {
			return err
		}
	}

	return c.Provide(NewRouter)
}
