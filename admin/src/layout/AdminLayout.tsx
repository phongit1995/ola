import { useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { App, Avatar, Badge, Dropdown, Layout, Menu, Space, Typography } from 'antd'
import {
  AimOutlined,
  CalendarOutlined,
  RobotOutlined,
  BellOutlined,
  CloudDownloadOutlined,
  AppstoreOutlined,
  CommentOutlined,
  FlagOutlined,
  FontSizeOutlined,
  CrownOutlined,
  DollarOutlined,
  EditOutlined,
  FileSearchOutlined,
  GiftOutlined,
  LineChartOutlined,
  LockOutlined,
  LogoutOutlined,
  NotificationOutlined,
  PlayCircleOutlined,
  RocketOutlined,
  SettingOutlined,
  SoundOutlined,
  SunOutlined,
  TagsOutlined,
  ShopOutlined,
  SkinOutlined,
  PictureOutlined,
  ReadOutlined,
  TeamOutlined,
  UnorderedListOutlined,
  UsergroupAddOutlined,
  UserOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { useAdminLogout } from '@/hooks/useAuthQueries'
import { ChangePasswordModal } from '@/pages/auth/ChangePasswordModal'
import { useAuthStore } from '@/store/authStore'
import { ApiError } from '@/lib/apiError'
import { useReportSummary } from '@/hooks/useReportSummary'

const { Sider, Header, Content } = Layout

const REPORTS_PATH = '/reports'
const REPORTS_LABEL = 'Báo cáo vi phạm'

const MENU_ITEMS = [
  { key: '/', icon: <AppstoreOutlined />, label: 'Tổng quan' },
  { key: '/analytics', icon: <LineChartOutlined />, label: 'Analytics' },
  {
    key: 'users',
    icon: <TeamOutlined />,
    label: 'Người dùng',
    children: [
      { key: '/users', icon: <TeamOutlined />, label: 'Danh sách' },
      { key: '/users/relationships', icon: <UsergroupAddOutlined />, label: 'Quan hệ' },
      { key: '/users/topups', icon: <DollarOutlined />, label: 'KEN' },
      { key: '/checkin', icon: <CalendarOutlined />, label: 'Điểm danh' },
      { key: '/users/settings', icon: <SettingOutlined />, label: 'Cài đặt' },
    ],
  },
  {
    key: 'rooms',
    icon: <CommentOutlined />,
    label: 'Phòng chat',
    children: [
      { key: '/rooms', icon: <UnorderedListOutlined />, label: 'Danh sách phòng' },
      { key: '/rooms/word-chain', icon: <FontSizeOutlined />, label: 'Phòng nối từ' },
    ],
  },
  { key: '/clans', icon: <FlagOutlined />, label: 'Clan' },
  {
    key: 'shop',
    icon: <ShopOutlined />,
    label: 'Cửa hàng',
    children: [
      { key: '/vip-packages', icon: <CrownOutlined />, label: 'VIP' },
      { key: '/gifts', icon: <GiftOutlined />, label: 'Quà tặng' },
      { key: '/megaphones', icon: <SoundOutlined />, label: 'Loa' },
      { key: '/avatar-frames', icon: <SkinOutlined />, label: 'Khung avatar' },
      { key: '/gift-codes', icon: <TagsOutlined />, label: 'Mã quà tặng' },
    ],
  },
  {
    key: 'games',
    icon: <RocketOutlined />,
    label: 'Trò chơi',
    children: [
      { key: '/games/egg', icon: <GiftOutlined />, label: 'Đập trứng' },
      { key: '/games/wheel', icon: <AppstoreOutlined />, label: 'Vòng quay' },
      { key: '/games/pen', icon: <AimOutlined />, label: 'Sút Pen' },
      { key: '/games/ken-treasure', icon: <GiftOutlined />, label: 'Rương Ken' },
      { key: '/games/mini-game', icon: <PlayCircleOutlined />, label: 'Mini game' },
      { key: '/games/ola-farm', icon: <SunOutlined />, label: 'Nông trại' },
    ],
  },
  { key: '/posts', icon: <PictureOutlined />, label: 'Bài đăng' },
  {
    key: 'stories',
    icon: <ReadOutlined />,
    label: 'Truyện',
    children: [
      { key: '/stories', icon: <UnorderedListOutlined />, label: 'Danh sách' },
      { key: '/stories/settings', icon: <SettingOutlined />, label: 'Cài đặt' },
    ],
  },
  { key: '/audit-logs', icon: <FileSearchOutlined />, label: 'Nhật ký admin' },
  {
    key: 'settings',
    icon: <SettingOutlined />,
    label: 'Cài đặt hệ thống',
    children: [
      { key: '/settings/topup', icon: <DollarOutlined />, label: 'Nạp KEN' },
      { key: '/settings/username-change', icon: <EditOutlined />, label: 'Đổi nickname' },
      { key: '/settings/announcements', icon: <NotificationOutlined />, label: 'Thông báo banner' },
      { key: '/settings/notification', icon: <BellOutlined />, label: 'Thông báo' },
      { key: '/settings/chat-bot', icon: <RobotOutlined />, label: 'Chat-bot' },
      { key: '/settings/app-update', icon: <CloudDownloadOutlined />, label: 'Cập nhật ứng dụng' },
    ],
  },
  { key: REPORTS_PATH, icon: <WarningOutlined />, label: REPORTS_LABEL },
]

const LEAF_KEYS = MENU_ITEMS.flatMap((item) => {
  const children = (item as { children?: { key: string }[] }).children
  return children ? children.map((child) => child.key) : [item.key]
})

const SHOP_KEYS = ['/vip-packages', '/gifts', '/megaphones', '/avatar-frames', '/gift-codes']

const MENU_PATH_ALIASES: Record<string, string> = {
  '/users/marriages': '/users/relationships',
  '/users/ken-transfers': '/users/topups',
  '/games/matches': '/games/mini-game',
  '/settings/push-campaigns': '/settings/notification',
  '/vip-shop': '/vip-packages',
  '/vip-purchases': '/vip-packages',
  '/vip-transfers': '/vip-packages',
  '/vip-day-transfers': '/vip-packages',
}

const PAGE_TITLES: Record<string, string> = {
  '/': 'Tổng quan',
  '/analytics': 'Analytics',
  '/users': 'Quản lý người dùng',
  '/users/relationships': 'Quan hệ bạn bè & theo dõi',
  '/users/marriages': 'Kết hôn & cầu hôn',
  '/rooms': 'Quản lý phòng chat',
  '/rooms/word-chain': 'Phòng nối từ',
  '/clans': 'Quản lý clan',
  '/vip-packages': 'Quản lý gói VIP',
  '/vip-shop': 'Icon VIP',
  '/vip-purchases': 'Lịch sử mua VIP',
  '/vip-transfers': 'Lịch sử chuyển VIP',
  '/vip-day-transfers': 'Lịch sử chuyển NSD',
  '/gifts': 'Danh sách quà',
  '/gifts/transactions': 'Sổ quà',
  '/gifts/settings': 'Cài đặt tặng quà',
  '/megaphones': 'Danh sách loa',
  '/megaphones/banned-words': 'Từ cấm',
  '/megaphones/settings': 'Cài đặt loa',
  '/avatar-frames': 'Khung avatar đang bán',
  '/avatar-frames/purchases': 'Lịch sử mua khung avatar',
  '/avatar-frames/transfers': 'Lịch sử chuyển khung avatar',
  '/gift-codes': 'Mã quà tặng',
  '/gift-codes/new': 'Tạo đợt mã quà tặng',
  '/gift-codes/attempts': 'Nhập mã lỗi',
  '/gift-codes/settings': 'Cài đặt mã quà tặng',
  '/checkin': 'Lịch điểm danh',
  '/checkin/history': 'Lịch sử điểm danh',
  '/checkin/stats': 'Thống kê điểm danh',
  '/checkin/settings': 'Cài đặt điểm danh',
  '/games/egg': 'Đập trứng',
  '/games/egg/stats': 'Thống kê trứng',
  '/games/wheel': 'Vòng quay may mắn',
  '/games/wheel/stats': 'Thống kê vòng quay',
  '/games/pen': 'Sút Pen',
  '/games/pen/stats': 'Thống kê Pen',
  '/games/ken-treasure': 'Rương Ken',
  '/games/mini-game': 'Mini game',
  '/games/ola-farm': 'Nông trại',
  '/games/matches/stats': 'Thống kê trận & cược',
  '/users/ken-transfers': 'Lịch sử chuyển Ken',
  '/users/topups': 'Lịch sử nạp KEN',
  '/users/settings': 'Cài đặt người dùng',
  '/posts': 'Quản lý bài đăng',
  '/stories': 'Quản lý truyện',
  '/stories/settings': 'Cài đặt truyện',
  '/audit-logs': 'Nhật ký admin',
  '/settings/topup': 'Cài đặt nạp KEN',
  '/settings/username-change': 'Cài đặt đổi nickname',
  '/settings/announcements': 'Thông báo banner',
  '/settings/notification': 'Thông báo',
  '/settings/chat-bot': 'Cài đặt chat-bot',
  '/settings/app-update': 'Cập nhật ứng dụng',
  [REPORTS_PATH]: REPORTS_LABEL,
}

export function AdminLayout() {
  const { message } = App.useApp()
  const adminLogout = useAdminLogout()
  const navigate = useNavigate()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const admin = useAuthStore((s) => s.admin)
  const clear = useAuthStore((s) => s.clear)
  const pendingReports = useReportSummary().data?.pending ?? 0
  const menuItems = MENU_ITEMS.map((item) =>
    item.key === REPORTS_PATH
      ? {
          ...item,
          label: (
            <Space size={6}>
              {REPORTS_LABEL}
              <Badge count={pendingReports} size="small" />
            </Space>
          ),
        }
      : item,
  )

  const menuPath =
    Object.entries(MENU_PATH_ALIASES).find(([prefix]) =>
      location.pathname.startsWith(prefix),
    )?.[1] ?? location.pathname

  const selectedKey =
    LEAF_KEYS.filter((key) => key !== '/' && menuPath.startsWith(key)).sort(
      (a, b) => b.length - a.length,
    )[0] ?? '/'

  const openKeys = [
    ...(selectedKey.startsWith('/users') || selectedKey === '/checkin' ? ['users'] : []),
    ...(selectedKey.startsWith('/rooms') ? ['rooms'] : []),
    ...(SHOP_KEYS.includes(selectedKey) ? ['shop'] : []),
    ...(selectedKey.startsWith('/games') ? ['games'] : []),
    ...(selectedKey.startsWith('/stories') ? ['stories'] : []),
    ...(selectedKey.startsWith('/settings') ? ['settings'] : []),
  ]

  async function logout() {
    try {
      await adminLogout.mutateAsync()
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401)) {
        message.warning(
          'Đã đăng xuất trên thiết bị này nhưng chưa thể xác nhận thu hồi phiên trên máy chủ',
        )
      }
    } finally {
      clear()
      navigate('/login', { replace: true })
    }
  }

  return (
    <Layout style={{ minHeight: '100dvh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        breakpoint="lg"
        width={232}
      >
        <div
          style={{
            height: 60,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '0 20px',
            color: '#fff',
          }}
        >
          <Avatar src="/favicon.png" size={32} shape="square" />
          {!collapsed && (
            <Typography.Text strong style={{ color: '#fff', fontSize: 16 }}>
              Ola Admin
            </Typography.Text>
          )}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          defaultOpenKeys={openKeys}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>

      <Layout>
        <Header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #e6e9ef',
          }}
        >
          <Typography.Title level={4} style={{ margin: 0 }}>
            {PAGE_TITLES[location.pathname] ?? PAGE_TITLES[selectedKey] ?? 'Tổng quan'}
          </Typography.Title>
          <Dropdown
            menu={{
              items: [
                {
                  key: 'change-password',
                  icon: <LockOutlined />,
                  label: 'Đổi mật khẩu',
                  onClick: () => setPasswordOpen(true),
                },
                {
                  key: 'logout',
                  icon: <LogoutOutlined />,
                  label: 'Đăng xuất',
                  danger: true,
                  onClick: logout,
                },
              ],
            }}
          >
            <div
              style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
            >
              <Avatar src={admin?.avatar} icon={<UserOutlined />} />
              <div style={{ lineHeight: 1.2 }}>
                <div style={{ fontWeight: 600 }}>{admin?.fullName || admin?.username}</div>
                <div style={{ fontSize: 12, color: '#6b7785' }}>{admin?.role}</div>
              </div>
            </div>
          </Dropdown>
        </Header>

        <Content style={{ margin: 24 }}>
          <Outlet />
        </Content>
      </Layout>

      <ChangePasswordModal
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
        onChanged={logout}
      />
    </Layout>
  )
}
