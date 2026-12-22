import { createBrowserRouter, Navigate } from 'react-router-dom'
import { LoginPage } from '@/pages/auth/LoginPage'
import { DashboardPage } from '@/pages/dashboard/DashboardPage'
import { AnalyticsPage } from '@/pages/analytics/AnalyticsPage'
import { UsersPage } from '@/pages/users/UsersPage'
import { UserSettingsPage } from '@/pages/users/UserSettingsPage'
import { MarriagesPage } from '@/pages/social/MarriagesPage'
import { RelationshipsPage } from '@/pages/social/RelationshipsPage'
import { RoomsPage } from '@/pages/rooms/RoomsPage'
import { WordChainPage } from '@/pages/word-chain/WordChainPage'
import { ClansPage } from '@/pages/clans/ClansPage'
import { VipPackagesPage } from '@/pages/vip/VipPackagesPage'
import { VipShopPage } from '@/pages/vip/VipShopPage'
import { VipPurchasesPage } from '@/pages/vip/VipPurchasesPage'
import { VipTransfersPage } from '@/pages/vip/VipTransfersPage'
import { VipDayTransfersPage } from '@/pages/vip/VipDayTransfersPage'
import { GiftsPage } from '@/pages/gifts/GiftsPage'
import { GiftTransactionsPage } from '@/pages/gifts/GiftTransactionsPage'
import { GiftSettingsPage } from '@/pages/gifts/GiftSettingsPage'
import { MegaphonesPage } from '@/pages/megaphones/MegaphonesPage'
import { MegaphoneSettingsPage } from '@/pages/megaphones/MegaphoneSettingsPage'
import { BannedWordsPage } from '@/pages/megaphones/BannedWordsPage'
import { AvatarFrameShopPage } from '@/pages/avatar-frames/AvatarFrameShopPage'
import { AvatarFramePurchasesPage } from '@/pages/avatar-frames/AvatarFramePurchasesPage'
import { AvatarFrameTransfersPage } from '@/pages/avatar-frames/AvatarFrameTransfersPage'
import { GiftCodesPage } from '@/pages/gift-codes/GiftCodesPage'
import { GiftCodeFormPage } from '@/pages/gift-codes/GiftCodeFormPage'
import { GiftCodeDetailPage } from '@/pages/gift-codes/GiftCodeDetailPage'
import { GiftCodeAttemptsPage } from '@/pages/gift-codes/GiftCodeAttemptsPage'
import { GiftCodeSettingsPage } from '@/pages/gift-codes/GiftCodeSettingsPage'
import { CheckinCalendarPage } from '@/pages/checkin/CheckinCalendarPage'
import { CheckinHistoryPage } from '@/pages/checkin/CheckinHistoryPage'
import { CheckinStatsPage } from '@/pages/checkin/CheckinStatsPage'
import { CheckinSettingsPage } from '@/pages/checkin/CheckinSettingsPage'
import { EggRewardsPage } from '@/pages/games/egg/EggRewardsPage'
import { EggStatsPage } from '@/pages/games/egg/EggStatsPage'
import { WheelRewardsPage } from '@/pages/games/wheel/WheelRewardsPage'
import { WheelStatsPage } from '@/pages/games/wheel/WheelStatsPage'
import { PenShotsPage } from '@/pages/games/pen/PenShotsPage'
import { PenStatsPage } from '@/pages/games/pen/PenStatsPage'
import { GameMatchStatsPage } from '@/pages/games/mini-game/GameMatchStatsPage'
import { KenChestsPage } from '@/pages/games/ken-chest/KenChestsPage'
import { KenTransfersPage } from '@/pages/ken-transfers/KenTransfersPage'
import { MiniGamePage } from '@/pages/games/mini-game/MiniGamePage'
import { OlaFarmPage } from '@/pages/games/ola-farm/OlaFarmPage'
import { PostsPage } from '@/pages/posts/PostsPage'
import { ReportsPage } from '@/pages/reports/ReportsPage'
import { ChatBotSettingsPage } from '@/pages/settings/ChatBotSettingsPage'
import { AppUpdateSettingsPage } from '@/pages/settings/AppUpdateSettingsPage'
import { TopupSettingsPage } from '@/pages/topup/TopupSettingsPage'
import { TopupTransactionsPage } from '@/pages/topup/TopupTransactionsPage'
import { UsernameChangeSettingsPage } from '@/pages/username-change/UsernameChangeSettingsPage'
import { AnnouncementPage } from '@/pages/settings/AnnouncementPage'
import { NotificationSettingsPage } from '@/pages/settings/NotificationSettingsPage'
import { AuditLogsPage } from '@/pages/audit-logs/AuditLogsPage'
import { StoriesPage } from '@/pages/stories/StoriesPage'
import { StorySettingsPage } from '@/pages/stories/StorySettingsPage'
import { AdminLayout } from '@/layout/AdminLayout'
import { RedirectIfAuthed, RequireAuth } from './RequireAuth'

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <RedirectIfAuthed>
        <LoginPage />
      </RedirectIfAuthed>
    ),
  },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AdminLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'analytics', element: <AnalyticsPage /> },
      { path: 'users', element: <UsersPage /> },
      { path: 'users/marriages', element: <MarriagesPage /> },
      { path: 'users/relationships', element: <RelationshipsPage /> },
      { path: 'users/settings', element: <UserSettingsPage /> },
      { path: 'rooms', element: <RoomsPage /> },
      { path: 'rooms/word-chain', element: <WordChainPage /> },
      { path: 'clans', element: <ClansPage /> },
      { path: 'vip-packages', element: <VipPackagesPage /> },
      { path: 'vip-shop', element: <VipShopPage /> },
      { path: 'vip-purchases', element: <VipPurchasesPage /> },
      { path: 'vip-transfers', element: <VipTransfersPage /> },
      { path: 'vip-day-transfers', element: <VipDayTransfersPage /> },
      { path: 'gifts', element: <GiftsPage /> },
      { path: 'gifts/transactions', element: <GiftTransactionsPage /> },
      { path: 'gifts/settings', element: <GiftSettingsPage /> },
      { path: 'megaphones', element: <MegaphonesPage /> },
      { path: 'megaphones/settings', element: <MegaphoneSettingsPage /> },
      { path: 'megaphones/banned-words', element: <BannedWordsPage /> },
      { path: 'avatar-frames', element: <AvatarFrameShopPage /> },
      { path: 'avatar-frames/purchases', element: <AvatarFramePurchasesPage /> },
      { path: 'avatar-frames/transfers', element: <AvatarFrameTransfersPage /> },
      { path: 'gift-codes', element: <GiftCodesPage /> },
      { path: 'gift-codes/new', element: <GiftCodeFormPage /> },
      { path: 'gift-codes/attempts', element: <GiftCodeAttemptsPage /> },
      { path: 'gift-codes/settings', element: <GiftCodeSettingsPage /> },
      { path: 'gift-codes/:id', element: <GiftCodeDetailPage /> },
      { path: 'gift-codes/:id/edit', element: <GiftCodeFormPage /> },
      { path: 'checkin', element: <CheckinCalendarPage /> },
      { path: 'checkin/history', element: <CheckinHistoryPage /> },
      { path: 'checkin/stats', element: <CheckinStatsPage /> },
      { path: 'checkin/settings', element: <CheckinSettingsPage /> },
      { path: 'games/egg', element: <EggRewardsPage /> },
      { path: 'games/egg/stats', element: <EggStatsPage /> },
      { path: 'games/wheel', element: <WheelRewardsPage /> },
      { path: 'games/wheel/stats', element: <WheelStatsPage /> },
      { path: 'games/pen', element: <PenShotsPage /> },
      { path: 'games/pen/stats', element: <PenStatsPage /> },
      { path: 'games/matches', element: <Navigate to="/games/mini-game?tab=history" replace /> },
      { path: 'games/matches/stats', element: <GameMatchStatsPage /> },
      { path: 'games/ken-treasure', element: <KenChestsPage /> },
      { path: 'games/mini-game', element: <MiniGamePage /> },
      { path: 'games/ola-farm', element: <OlaFarmPage /> },
      { path: 'users/ken-transfers', element: <KenTransfersPage /> },
      { path: 'users/topups', element: <TopupTransactionsPage /> },
      { path: 'users/username-changes', element: <Navigate to="/users/settings?tab=username-changes" replace /> },
      { path: 'ken-transfers', element: <Navigate to="/users/ken-transfers" replace /> },
      { path: 'posts', element: <PostsPage /> },
      { path: 'me', element: <Navigate to="/posts" replace /> },
      { path: 'reports', element: <ReportsPage /> },
      { path: 'stories', element: <StoriesPage /> },
      { path: 'stories/settings', element: <StorySettingsPage /> },
      { path: 'settings/topup', element: <TopupSettingsPage /> },
      { path: 'settings/username-change', element: <UsernameChangeSettingsPage /> },
      { path: 'settings/announcements', element: <AnnouncementPage /> },
      { path: 'settings/notification', element: <NotificationSettingsPage /> },
      { path: 'settings/push-campaigns', element: <Navigate to="/settings/notification" replace /> },
      { path: 'settings/chat-bot', element: <ChatBotSettingsPage /> },
      { path: 'settings/app-update', element: <AppUpdateSettingsPage /> },
      { path: 'audit-logs', element: <AuditLogsPage /> },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
])
