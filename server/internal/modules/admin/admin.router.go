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
	"ola-chat-server/internal/utils"
)

type Router struct {
	auditMiddleware    *adminaudit.Middleware
	auditRouter        *adminaudit.Router
	analyticsRouter    *adminanalytics.Router
	dashboardRouter    *admindashboard.Router
	authRouter         *adminauth.Router
	userRouter         *adminuser.Router
	meRouter           *adminme.Router
	momentRouter       *adminmoment.Router
	roomRouter         *adminroom.Router
	clanRouter         *adminclan.Router
	uploadRouter       *adminupload.Router
	vipRouter          *adminvip.Router
	eggRouter          *adminegg.Router
	wheelRouter        *adminwheel.Router
	kenRouter          *adminken.Router
	kenChestRouter     *adminkenchest.Router
	giftRouter         *admingift.Router
	megaphoneRouter    *adminmegaphone.Router
	penRouter          *adminpen.Router
	gameMatchRouter    *admingamematch.Router
	marriageRouter     *adminmarriage.Router
	relationshipRouter *adminrelationship.Router
	settingRouter      *adminsetting.Router
	miniGameRouter     *adminminigame.Router
	olaFarmRouter      *adminolafarm.Router
	announcementRouter *adminannouncement.Router
	topupRouter        *admintopup.Router
	wordChainRouter    *adminwordchain.Router
	storyRouter        *adminstory.Router
	reportRouter       *adminreport.Router
	pushCampaignRouter *adminpushcampaign.Router
	conversationRouter *adminconversation.Router
	giftCodeRouter     *admingiftcode.Router
	checkinRouter      *admincheckin.Router
	avatarFrameRouter  *adminavatarframe.Router
}

func NewRouter(auditMiddleware *adminaudit.Middleware, auditRouter *adminaudit.Router, analyticsRouter *adminanalytics.Router, dashboardRouter *admindashboard.Router, authRouter *adminauth.Router, userRouter *adminuser.Router, meRouter *adminme.Router, momentRouter *adminmoment.Router, roomRouter *adminroom.Router, clanRouter *adminclan.Router, uploadRouter *adminupload.Router, vipRouter *adminvip.Router, eggRouter *adminegg.Router, wheelRouter *adminwheel.Router, kenRouter *adminken.Router, kenChestRouter *adminkenchest.Router, giftRouter *admingift.Router, megaphoneRouter *adminmegaphone.Router, penRouter *adminpen.Router, gameMatchRouter *admingamematch.Router, marriageRouter *adminmarriage.Router, relationshipRouter *adminrelationship.Router, settingRouter *adminsetting.Router, miniGameRouter *adminminigame.Router, olaFarmRouter *adminolafarm.Router, announcementRouter *adminannouncement.Router, topupRouter *admintopup.Router, wordChainRouter *adminwordchain.Router, storyRouter *adminstory.Router, reportRouter *adminreport.Router, pushCampaignRouter *adminpushcampaign.Router, conversationRouter *adminconversation.Router, giftCodeRouter *admingiftcode.Router, avatarFrameRouter *adminavatarframe.Router, checkinRouter *admincheckin.Router) *Router {
	return &Router{auditMiddleware: auditMiddleware, auditRouter: auditRouter, analyticsRouter: analyticsRouter, dashboardRouter: dashboardRouter, authRouter: authRouter, userRouter: userRouter, meRouter: meRouter, momentRouter: momentRouter, roomRouter: roomRouter, clanRouter: clanRouter, uploadRouter: uploadRouter, vipRouter: vipRouter, eggRouter: eggRouter, wheelRouter: wheelRouter, kenRouter: kenRouter, kenChestRouter: kenChestRouter, giftRouter: giftRouter, megaphoneRouter: megaphoneRouter, penRouter: penRouter, gameMatchRouter: gameMatchRouter, marriageRouter: marriageRouter, relationshipRouter: relationshipRouter, settingRouter: settingRouter, miniGameRouter: miniGameRouter, olaFarmRouter: olaFarmRouter, announcementRouter: announcementRouter, topupRouter: topupRouter, wordChainRouter: wordChainRouter, storyRouter: storyRouter, reportRouter: reportRouter, pushCampaignRouter: pushCampaignRouter, conversationRouter: conversationRouter, giftCodeRouter: giftCodeRouter, avatarFrameRouter: avatarFrameRouter, checkinRouter: checkinRouter}
}

func (r *Router) Setup(api *utils.AppGroup) {
	admin := api.Group("/admin", r.auditMiddleware.Record())
	{
		r.auditRouter.Setup(admin)
		r.dashboardRouter.Setup(admin)
		r.analyticsRouter.Setup(admin)
		r.authRouter.Setup(admin)
		r.userRouter.Setup(admin)
		r.meRouter.Setup(admin)
		r.momentRouter.Setup(admin)
		r.roomRouter.Setup(admin)
		r.clanRouter.Setup(admin)
		r.uploadRouter.Setup(admin)
		r.vipRouter.Setup(admin)
		r.eggRouter.Setup(admin)
		r.wheelRouter.Setup(admin)
		r.kenRouter.Setup(admin)
		r.kenChestRouter.Setup(admin)
		r.giftRouter.Setup(admin)
		r.megaphoneRouter.Setup(admin)
		r.penRouter.Setup(admin)
		r.gameMatchRouter.Setup(admin)
		r.marriageRouter.Setup(admin)
		r.relationshipRouter.Setup(admin)
		r.settingRouter.Setup(admin)
		r.miniGameRouter.Setup(admin)
		r.olaFarmRouter.Setup(admin)
		r.announcementRouter.Setup(admin)
		r.topupRouter.Setup(admin)
		r.wordChainRouter.Setup(admin)
		r.storyRouter.Setup(admin)
		r.reportRouter.Setup(admin)
		r.pushCampaignRouter.Setup(admin)
		r.conversationRouter.Setup(admin)
		r.giftCodeRouter.Setup(admin)
		r.avatarFrameRouter.Setup(admin)
		r.checkinRouter.Setup(admin)
	}
}
