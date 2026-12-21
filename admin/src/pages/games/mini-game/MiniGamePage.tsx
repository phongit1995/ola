import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  App,
  Avatar,
  Button,
  Card,
  Space,
  Switch,
  Tabs,
  Tag,
  Typography,
  type TableColumnsType,
} from 'antd'
import {
  DeleteOutlined,
  EditOutlined,
  LinkOutlined,
  PlayCircleOutlined,
  PlusOutlined,
} from '@ant-design/icons'
import {
  useDeleteMiniGame,
  useMiniGameOrder,
  useMiniGames,
  useUpdateMiniGame,
} from './useMiniGameQueries'
import { MoveToTopButton, RenumberButton } from '@/components/ListOrderButtons'
import { SortableTable } from '@/components/SortableTable'
import { errorMessage } from '@/lib/apiError'
import { MiniGameFormModal } from './MiniGameFormModal'
import { GameMatchesPage } from './GameMatchesPage'
import { GameLevelsTab } from './GameLevelsTab'
import { OlaFarmSettingsTab } from './OlaFarmSettingsTab'
import type { MiniGame } from '@/types'
import { TAB_KEYS } from './constants'
type TabKey = (typeof TAB_KEYS)[number]

function MiniGameListTab() {
  const { message, modal } = App.useApp()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<MiniGame | null>(null)

  const { data, isFetching } = useMiniGames()
  const games = data ?? []
  const order = useMiniGameOrder(games)
  const updateGame = useUpdateMiniGame()
  const deleteGame = useDeleteMiniGame()

  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(game: MiniGame) {
    setEditing(game)
    setFormOpen(true)
  }

  function toggleEnabled(game: MiniGame, isEnabled: boolean) {
    modal.confirm({
      title: isEnabled ? 'Bật game này?' : 'Tắt game này?',
      content: isEnabled
        ? `${game.name} sẽ hiển thị trong danh sách mini game của người dùng.`
        : `${game.name} sẽ bị ẩn khỏi danh sách mini game ngay lập tức.`,
      okText: isEnabled ? 'Bật' : 'Tắt',
      okButtonProps: { danger: !isEnabled },
      cancelText: 'Huỷ',
      onOk: async () => {
        try {
          await updateGame.mutateAsync({ id: game.id, payload: { isEnabled } })
          message.success(isEnabled ? 'Đã bật game' : 'Đã tắt game')
        } catch (err) {
          message.error(errorMessage(err, 'Thao tác thất bại'))
        }
      },
    })
  }

  function removeGame(game: MiniGame) {
    modal.confirm({
      title: 'Xoá mini game?',
      content: `${game.name} — game sẽ biến mất khỏi danh sách của người dùng.`,
      okText: 'Xoá',
      okButtonProps: { danger: true },
      cancelText: 'Huỷ',
      onOk: async () => {
        try {
          await deleteGame.mutateAsync(game.id)
          message.success('Đã xoá mini game')
        } catch (err) {
          message.error(errorMessage(err, 'Xoá thất bại'))
        }
      },
    })
  }

  const columns: TableColumnsType<MiniGame> = [
    {
      title: 'Game',
      dataIndex: 'name',
      render: (_, game) => (
        <Space>
          <Avatar
            shape="square"
            size={40}
            src={game.iconUrl || undefined}
            icon={<PlayCircleOutlined />}
          />
          <Space direction="vertical" size={0}>
            <Typography.Text strong>{game.name}</Typography.Text>
            <Tag style={{ marginInlineEnd: 0 }}>{game.slug}</Tag>
          </Space>
        </Space>
      ),
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      ellipsis: true,
      render: (v: string) => v || <Typography.Text type="secondary">—</Typography.Text>,
    },
    {
      title: 'URL game',
      dataIndex: 'gameUrl',
      width: 240,
      ellipsis: true,
      render: (url: string) => (
        <Typography.Link href={url} target="_blank" rel="noreferrer">
          <LinkOutlined /> {url}
        </Typography.Link>
      ),
    },
    {
      title: 'Thứ tự',
      dataIndex: 'sortOrder',
      width: 90,
      render: (v: number) => v ?? 0,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isEnabled',
      width: 130,
      render: (isEnabled: boolean, game) => (
        <Space>
          <Switch
            checked={isEnabled}
            loading={updateGame.isPending}
            onChange={(value) => toggleEnabled(game, value)}
          />
          <Tag color={isEnabled ? 'green' : 'default'}>{isEnabled ? 'Bật' : 'Tắt'}</Tag>
        </Space>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 200,
      render: (_, game) => (
        <Space>
          <MoveToTopButton
            name={game.name}
            disabled={order.isFirst(game) || order.saving}
            onClick={() => order.moveToTop(game)}
          />
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(game)}>
            Sửa
          </Button>
          <Button size="small" danger icon={<DeleteOutlined />} onClick={() => removeGame(game)} />
        </Space>
      ),
    },
  ]

  return (
    <>
      <div
        style={{
          marginBottom: 16,
          display: 'flex',
          justifyContent: 'flex-end',
        }}
      >
        <Space>
          <RenumberButton disabled={order.numbered || order.saving} onClick={order.renumber} />
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Tạo mini game
          </Button>
        </Space>
      </div>
      <SortableTable<MiniGame>
        items={games}
        columns={columns}
        loading={isFetching}
        scroll={{ x: 990 }}
        pagination={false}
        footer={() => `${games.length} game. Kéo biểu tượng đầu dòng để đổi thứ tự.`}
        reorderDisabled={order.saving}
        onReorder={order.save}
      />
      <MiniGameFormModal
        open={formOpen}
        game={editing}
        nextPosition={order.nextPosition}
        onClose={() => setFormOpen(false)}
      />
    </>
  )
}

export function MiniGamePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const activeKey: TabKey = TAB_KEYS.includes(tabParam as TabKey) ? (tabParam as TabKey) : 'list'

  function changeTab(key: string) {
    setSearchParams(key === 'list' ? {} : { tab: key }, { replace: true })
  }

  return (
    <Card>
      <Tabs
        activeKey={activeKey}
        onChange={changeTab}
        items={[
          { key: 'list', label: 'Danh sách game', children: <MiniGameListTab /> },
          { key: 'history', label: 'Lịch sử trận PvP', children: <GameMatchesPage /> },
          { key: 'levels', label: 'Level người chơi', children: <GameLevelsTab /> },
          { key: 'ola-farm', label: 'Nông trại', children: <OlaFarmSettingsTab /> },
        ]}
      />
    </Card>
  )
}
