import { avatarFrameLabel } from '@ola/shared/lib/avatarFrame'
import { useState, type ReactNode } from 'react'
import { Avatar, Button, Modal, Skeleton, Tag, Typography } from 'antd'
import {
  CommentOutlined,
  CrownOutlined,
  EditOutlined,
  FileTextOutlined,
  HistoryOutlined,
  LockOutlined,
  PlusOutlined,
  SkinOutlined,
  SoundOutlined,
  UserOutlined,
  WalletOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { useUserDetail } from '@/hooks/useUserQueries'
import { formatCount, formatDateTime } from '@/lib/format'
import { vipIconUrl, vipName } from '@/lib/vipCatalog'
import { GENDER, VIOLATION_LOCK_LABEL } from './constants'
import { KenAdjustModal } from './KenAdjustModal'
import { KenHistoryModal } from './KenHistoryModal'
import { UserMeModal } from './UserMeModal'
import { UserVipIconsModal } from './UserVipIconsModal'
import { UserAvatarFramesModal } from './UserAvatarFramesModal'
import { UserMegaphoneTicketsModal } from './UserMegaphoneTicketsModal'
import { UserVipHistoryModal } from './UserVipHistoryModal'
import { UserSessionsModal } from './UserSessionsModal'
import { UserViolationsModal } from './UserViolationsModal'
import { EditUsernameModal } from './EditUsernameModal'
import { EditContactModal } from './EditContactModal'
import { ResetPasswordModal } from './ResetPasswordModal'
import { AddVipDaysModal } from './AddVipDaysModal'
import { UserConversationsModal } from '@/pages/conversations/UserConversationsModal'
import { isViolationLock, vipDaysLeft, violationLockPeriod } from './utils'

interface UserDetailModalProps {
  userId: string | null
  open: boolean
  onClose: () => void
}

const labelStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  color: '#8c98a4',
  textTransform: 'uppercase',
  letterSpacing: 0.4,
  marginBottom: 4,
}

function Section({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={labelStyle}>{title}</div>
        {extra}
      </div>
      {children}
    </div>
  )
}

function StatBox({ label, value }: { label: string; value: number }) {
  return (
    <div
      style={{
        flex: 1,
        textAlign: 'center',
        padding: '8px 8px',
        background: '#f6f8fa',
        borderRadius: 10,
      }}
    >
      <div style={{ fontSize: 18, fontWeight: 700 }}>{formatCount(value)}</div>
      <div style={{ fontSize: 12, color: '#6b7785' }}>{label}</div>
    </div>
  )
}

function Row({ label, value }: { label: string; value?: ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '3px 0' }}>
      <span style={{ color: '#6b7785' }}>{label}</span>
      <span style={{ textAlign: 'right', wordBreak: 'break-word' }}>{value || '—'}</span>
    </div>
  )
}

export function UserDetailModal({ userId, open, onClose }: UserDetailModalProps) {
  const { data, isLoading } = useUserDetail(open ? userId : null)
  const gender = data?.gender ? GENDER[data.gender] ?? { label: data.gender, color: 'default' } : null
  const [adjustOpen, setAdjustOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [sessionsOpen, setSessionsOpen] = useState(false)
  const [meOpen, setMeOpen] = useState(false)
  const [vipsOpen, setVipsOpen] = useState(false)
  const [framesOpen, setFramesOpen] = useState(false)
  const [ticketsOpen, setTicketsOpen] = useState(false)
  const [vipHistoryOpen, setVipHistoryOpen] = useState(false)
  const [usernameOpen, setUsernameOpen] = useState(false)
  const [contactOpen, setContactOpen] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [vipDaysOpen, setVipDaysOpen] = useState(false)
  const [conversationsOpen, setConversationsOpen] = useState(false)
  const [violationsOpen, setViolationsOpen] = useState(false)
  const violationLocked = data != null && isViolationLock(data)

  return (
    <>
    <Modal
      title="Chi tiết người dùng"
      open={open}
      onCancel={onClose}
      centered
      width={560}
      styles={{ body: { maxHeight: '72vh', overflowY: 'auto', paddingRight: 8 } }}
      footer={
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 }}>
          <Button icon={<FileTextOutlined />} disabled={!userId} onClick={() => setMeOpen(true)}>
            Bài đăng (Me)
          </Button>
          <Button icon={<CrownOutlined />} disabled={!userId} onClick={() => setVipsOpen(true)}>
            VIP đang có
          </Button>
          <Button icon={<SkinOutlined />} disabled={!userId} onClick={() => setFramesOpen(true)}>
            Khung avatar
          </Button>
          <Button icon={<SoundOutlined />} disabled={!userId} onClick={() => setTicketsOpen(true)}>
            Vé loa
          </Button>
          <Button icon={<CrownOutlined />} disabled={!userId} onClick={() => setVipHistoryOpen(true)}>
            Lịch sử VIP
          </Button>
          <Button icon={<HistoryOutlined />} disabled={!userId} onClick={() => setHistoryOpen(true)}>
            Lịch sử Ken
          </Button>
          <Button icon={<HistoryOutlined />} disabled={!userId} onClick={() => setSessionsOpen(true)}>
            Lịch sử đăng nhập
          </Button>
          <Button icon={<WarningOutlined />} disabled={!userId} onClick={() => setViolationsOpen(true)}>
            Vi phạm
          </Button>
          <Button icon={<LockOutlined />} disabled={!userId} onClick={() => setPasswordOpen(true)}>
            Đổi mật khẩu
          </Button>
          <Button
            type="primary"
            ghost
            icon={<WalletOutlined />}
            disabled={!userId}
            onClick={() => setAdjustOpen(true)}
          >
            Tặng / Trừ Ken
          </Button>
          <Button onClick={onClose}>Đóng</Button>
        </div>
      }
    >
      {isLoading || !data ? (
        <Skeleton active avatar paragraph={{ rows: 6 }} />
      ) : (
        <>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              padding: 16,
              background: '#fafbfc',
              border: '1px solid #eef1f4',
              borderRadius: 12,
            }}
          >
            <Avatar src={data.avatar} icon={<UserOutlined />} size={72} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 18, fontWeight: 600 }}>
                {data.fullName || data.username}
                {data.isVip && <CrownOutlined style={{ color: '#faad14', marginLeft: 8 }} />}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#6b7785', marginBottom: 6 }}>
                <span>@{data.username}</span>
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => setUsernameOpen(true)}
                />
              </div>
              <div>
                {data.isActive ? (
                  <Tag color="green">Hoạt động</Tag>
                ) : (
                  <Tag color="red">{violationLocked ? VIOLATION_LOCK_LABEL : 'Đã khoá'}</Tag>
                )}
                {gender && <Tag color={gender.color}>{gender.label}</Tag>}
                {data.isVip && <Tag color="gold">VIP</Tag>}
              </div>
              {violationLocked && (
                <div style={{ fontSize: 12, color: '#cf1322', marginTop: 4 }}>
                  {VIOLATION_LOCK_LABEL} {violationLockPeriod(data.lockedUntil)}
                </div>
              )}
            </div>
            <Button icon={<CommentOutlined />} onClick={() => setConversationsOpen(true)} style={{ flexShrink: 0 }}>
              Hội thoại
            </Button>
          </div>

          <Section title="Thống kê">
            <div style={{ display: 'flex', gap: 12 }}>
              <StatBox label="Follower" value={data.followerCount ?? 0} />
              <StatBox label="Following" value={data.followingCount ?? 0} />
              <StatBox label="Ken" value={data.ken ?? 0} />
            </div>
          </Section>

          <Section
            title="Liên hệ"
            extra={
              <Button type="text" size="small" icon={<EditOutlined />} onClick={() => setContactOpen(true)}>
                Sửa
              </Button>
            }
          >
            <Row
              label="Email"
              value={
                data.email ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ wordBreak: 'break-all' }}>{data.email}</span>
                    {data.emailVerified ? (
                      <Tag color="green" style={{ margin: 0 }}>Đã xác thực</Tag>
                    ) : (
                      <Tag style={{ margin: 0 }}>Chưa xác thực</Tag>
                    )}
                  </span>
                ) : undefined
              }
            />
            {data.emailVerified && (
              <Row label="Ngày xác thực email" value={formatDateTime(data.emailVerifiedAt)} />
            )}
            <Row label="Số điện thoại" value={data.phone} />
            <Row label="Ngày sinh" value={data.dateOfBirth} />
          </Section>

          {data.bio && (
            <Section title="Giới thiệu">
              <Typography.Paragraph style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}>
                {data.bio}
              </Typography.Paragraph>
            </Section>
          )}

          <Section title="VIP">
            {(() => {
              const days = vipDaysLeft(data.vipEndTime)
              return (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '3px 0' }}>
                  <span style={{ color: '#6b7785' }}>Còn hạn VIP</span>
                  {days && days > 0 ? (
                    <>
                      <Tag color="gold" style={{ margin: 0 }}>{`Còn ${days} ngày`}</Tag>
                      <span style={{ color: '#8c98a4', fontSize: 12 }}>
                        {formatDateTime(data.vipEndTime)}
                      </span>
                    </>
                  ) : (
                    <Tag style={{ margin: 0 }}>{data.vipEndTime ? 'Đã hết hạn' : 'Chưa có VIP'}</Tag>
                  )}
                  <Button
                    type="primary"
                    ghost
                    size="small"
                    icon={<PlusOutlined />}
                    disabled={!userId}
                    onClick={() => setVipDaysOpen(true)}
                    style={{ marginLeft: 'auto' }}
                  >
                    Cộng / Trừ ngày
                  </Button>
                </div>
              )
            })()}
            <Row
              label="Icon đang dùng"
              value={
                data.vipUsed ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <img
                      src={vipIconUrl(Number(data.vipUsed))}
                      alt={vipName(Number(data.vipUsed))}
                      width={24}
                      height={24}
                      style={{ objectFit: 'contain' }}
                      onError={(e) => {
                        e.currentTarget.style.visibility = 'hidden'
                      }}
                    />
                    <span>{vipName(Number(data.vipUsed))}</span>
                    {data.vipUsedExpiresAt && (
                      <span style={{ color: '#8c98a4' }}>{`· hết hạn ${formatDateTime(data.vipUsedExpiresAt)}`}</span>
                    )}
                  </span>
                ) : (
                  'Không dùng icon'
                )
              }
            />
            <Row
              label="Khung đang đeo"
              value={
                data.avatarFrameId
                  ? `${avatarFrameLabel(data.avatarFrameId)} (#${data.avatarFrameId})${
                      data.avatarFrameExpiresAt ? ` · hết hạn ${formatDateTime(data.avatarFrameExpiresAt)}` : ''
                    }`
                  : 'Không đeo khung'
              }
            />
          </Section>

          <Section title="Hoạt động">
            <Row label="Đăng nhập cuối" value={formatDateTime(data.lastLoginAt)} />
            <Row
              label="IP đăng nhập cuối"
              value={
                data.lastLoginIp ? (
                  <Typography.Text copyable style={{ fontSize: 13 }}>
                    {data.lastLoginIp}
                  </Typography.Text>
                ) : undefined
              }
            />
            <Row label="Ngày tạo" value={formatDateTime(data.createdAt)} />
            <Row label="Cập nhật" value={formatDateTime(data.updatedAt)} />
            <Row
              label="ID"
              value={
                <Typography.Text copyable style={{ fontSize: 12 }}>
                  {data.id}
                </Typography.Text>
              }
            />
          </Section>
        </>
      )}
    </Modal>
    <KenAdjustModal
      open={adjustOpen}
      userId={userId}
      username={data?.username}
      currentKen={data?.ken}
      onClose={() => setAdjustOpen(false)}
    />
    <KenHistoryModal
      open={historyOpen}
      userId={userId}
      username={data?.username}
      onClose={() => setHistoryOpen(false)}
    />
    <UserMeModal
      open={meOpen}
      userId={userId}
      username={data?.username}
      onClose={() => setMeOpen(false)}
    />
    <UserVipIconsModal
      open={vipsOpen}
      userId={userId}
      username={data?.username}
      onClose={() => setVipsOpen(false)}
    />
    <UserAvatarFramesModal
      open={framesOpen}
      userId={userId}
      username={data?.username}
      onClose={() => setFramesOpen(false)}
    />
    <UserMegaphoneTicketsModal
      open={ticketsOpen}
      userId={userId}
      username={data?.username}
      onClose={() => setTicketsOpen(false)}
    />
    <UserVipHistoryModal
      open={vipHistoryOpen}
      userId={userId}
      username={data?.username}
      onClose={() => setVipHistoryOpen(false)}
    />
    <UserSessionsModal
      open={sessionsOpen}
      userId={userId}
      username={data?.username}
      onClose={() => setSessionsOpen(false)}
    />
    <EditUsernameModal
      open={usernameOpen}
      userId={userId}
      currentUsername={data?.username}
      onClose={() => setUsernameOpen(false)}
    />
    <EditContactModal
      open={contactOpen}
      user={data}
      onClose={() => setContactOpen(false)}
    />
    <ResetPasswordModal
      open={passwordOpen}
      userId={userId}
      username={data?.username}
      onClose={() => setPasswordOpen(false)}
    />
    <AddVipDaysModal
      open={vipDaysOpen}
      userId={userId}
      username={data?.username}
      onClose={() => setVipDaysOpen(false)}
    />
    <UserViolationsModal
      open={violationsOpen}
      userId={userId}
      username={data?.username}
      user={data}
      onClose={() => setViolationsOpen(false)}
    />
    <UserConversationsModal
      open={conversationsOpen}
      userId={userId}
      username={data?.username}
      onClose={() => setConversationsOpen(false)}
    />
    </>
  )
}
