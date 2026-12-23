import { useState } from 'react'
import {
  Alert,
  App,
  Button,
  Descriptions,
  Drawer,
  Empty,
  Select,
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
  Typography,
  type TableColumnsType,
} from 'antd'
import { UserBriefCell } from '@/components/UserBriefCell'
import { errorMessage } from '@/lib/apiError'
import { formatCount, formatDateTime } from '@/lib/format'
import type {
  OlaFarmDetail,
  OlaFarmExchange,
  OlaFarmMachine,
  OlaFarmOperation,
  OlaFarmOperationKind,
  OlaFarmPen,
  OlaFarmPlot,
} from '@/types'
import { OlaFarmActionModal, type OlaFarmAction } from './OlaFarmActionModal'
import { HISTORY_PAGE_SIZE, OPERATION_KIND_META } from './constants'
import { useBlockOlaFarm, useOlaFarm, useOlaFarmExchanges, useOlaFarmOperations } from './useOlaFarmQueries'
import { signed, summarizeActions } from './utils'

const DRAWER_SIZE = 960

function readyText(ready: boolean, readyAt?: string) {
  return ready ? <Tag color="green">Đã xong</Tag> : `Xong lúc ${formatDateTime(readyAt)}`
}

function FarmContent({ farm }: { farm: OlaFarmDetail }) {
  const plotColumns: TableColumnsType<OlaFarmPlot> = [
    { title: 'Ô', dataIndex: 'id', width: 70 },
    { title: 'Cây', dataIndex: 'crop' },
    { title: 'Cấp ô', dataIndex: 'level', width: 80 },
    { title: 'Trạng thái', key: 'ready', render: (_, row) => readyText(row.ready, row.readyAt) },
  ]
  const penColumns: TableColumnsType<OlaFarmPen> = [
    { title: 'Chuồng', dataIndex: 'name' },
    { title: 'Con vật', dataIndex: 'animal' },
    { title: 'Số con', key: 'animals', render: (_, row) => `${row.animals}/${row.capacity}` },
    { title: 'Đang làm', dataIndex: 'working', width: 100 },
    { title: 'Chờ thu', dataIndex: 'ready', width: 100 },
  ]
  const machineColumns: TableColumnsType<OlaFarmMachine> = [
    { title: 'Máy', dataIndex: 'name' },
    {
      title: 'Đang làm',
      key: 'job',
      render: (_, row) =>
        row.job ? (
          <Space orientation="vertical" size={0}>
            <span>{row.job.name}</span>
            <Typography.Text type="secondary">{readyText(row.job.ready, row.job.readyAt)}</Typography.Text>
          </Space>
        ) : (
          '—'
        ),
    },
    {
      title: 'Hàng chờ',
      key: 'waiting',
      render: (_, row) => `${row.waiting.length}/${row.capacity}${row.waiting.length ? `: ${row.waiting.join(', ')}` : ''}`,
    },
    { title: 'Chờ nhận', key: 'tray', render: (_, row) => (row.tray.length ? row.tray.join(', ') : '—') },
  ]

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <Descriptions size="small" bordered column={2}>
        <Descriptions.Item label="Đất trồng">
          Đã mở {farm.fields.unlocked}/{farm.fields.total} ô, đang trồng {farm.fields.planted.length}
        </Descriptions.Item>
        <Descriptions.Item label="Đã thu hoạch">{formatCount(farm.harvested)}</Descriptions.Item>
        <Descriptions.Item label="Đã bán">{formatCount(farm.sold)}</Descriptions.Item>
        <Descriptions.Item label="Xu kiếm được">{formatCount(farm.earned)}</Descriptions.Item>
      </Descriptions>
      <Table<OlaFarmPlot>
        size="small"
        title={() => 'Ô đang trồng'}
        rowKey="id"
        columns={plotColumns}
        dataSource={farm.fields.planted}
        pagination={false}
        locale={{ emptyText: 'Không có ô nào đang trồng' }}
      />
      <Table<OlaFarmPen>
        size="small"
        title={() => 'Chuồng'}
        rowKey="plot"
        columns={penColumns}
        dataSource={farm.pens}
        pagination={false}
        locale={{ emptyText: 'Chưa xây chuồng' }}
      />
      <Table<OlaFarmMachine>
        size="small"
        title={() => 'Máy'}
        rowKey="id"
        columns={machineColumns}
        dataSource={farm.machines}
        pagination={false}
        locale={{ emptyText: 'Chưa có máy' }}
      />
      <Table
        size="small"
        title={() => 'Kho'}
        rowKey="key"
        columns={[
          { title: 'Hàng', dataIndex: 'name' },
          { title: 'Số lượng', dataIndex: 'quantity', align: 'right', render: (v: number) => formatCount(v) },
        ]}
        dataSource={farm.inventory}
        pagination={false}
        locale={{ emptyText: 'Kho trống' }}
      />
    </Space>
  )
}

function OperationsTab({ userId }: { userId: string }) {
  const [kind, setKind] = useState<OlaFarmOperationKind | undefined>()
  const [page, setPage] = useState(1)
  const { data, isFetching } = useOlaFarmOperations(userId, {
    kind,
    limit: HISTORY_PAGE_SIZE,
    offset: (page - 1) * HISTORY_PAGE_SIZE,
  })

  const columns: TableColumnsType<OlaFarmOperation> = [
    { title: 'Lúc', dataIndex: 'createdAt', width: 150, render: (v: string) => formatDateTime(v) },
    {
      title: 'Loại',
      dataIndex: 'kind',
      width: 150,
      render: (v: OlaFarmOperationKind) => <Tag color={OPERATION_KIND_META[v].color}>{OPERATION_KIND_META[v].label}</Tag>,
    },
    {
      title: 'Chi tiết',
      key: 'detail',
      render: (_, row) => (
        <Space orientation="vertical" size={0}>
          {row.actions?.length ? <span>{summarizeActions(row.actions)}</span> : null}
          {row.errorCode ? (
            <Typography.Text type="danger">
              Bị từ chối sau {row.applied} thao tác ({row.errorCode})
            </Typography.Text>
          ) : null}
          {row.admin ? (
            <Typography.Text type="secondary">
              {row.admin.fullName || row.admin.username}: {row.note}
            </Typography.Text>
          ) : null}
        </Space>
      ),
    },
    { title: 'Xu', key: 'coins', width: 150, align: 'right', render: (_, row) => `${signed(row.coinsDelta)} → ${formatCount(row.coinsAfter)}` },
    {
      title: 'Kim cương',
      key: 'diamonds',
      width: 130,
      align: 'right',
      render: (_, row) => `${signed(row.diamondsDelta)} → ${formatCount(row.diamondsAfter)}`,
    },
    { title: 'XP', dataIndex: 'xpDelta', width: 90, align: 'right', render: (v: number) => signed(v) },
  ]

  return (
    <Space orientation="vertical" size={12} style={{ width: '100%' }}>
      <Select<OlaFarmOperationKind | undefined>
        allowClear
        placeholder="Mọi loại"
        style={{ width: 200 }}
        value={kind}
        options={Object.entries(OPERATION_KIND_META).map(([value, meta]) => ({
          value: value as OlaFarmOperationKind,
          label: meta.label,
        }))}
        onChange={(value) => {
          setKind(value)
          setPage(1)
        }}
      />
      <Typography.Text type="secondary">
        Thao tác chơi thường chỉ giữ 30 ngày. Tạo nông trại, chơi lại, đổi KEN và thao tác admin được giữ lâu dài.
      </Typography.Text>
      <Table<OlaFarmOperation>
        size="small"
        rowKey="id"
        columns={columns}
        dataSource={data?.items}
        loading={isFetching}
        scroll={{ x: 860 }}
        pagination={{
          current: page,
          pageSize: HISTORY_PAGE_SIZE,
          total: data?.total ?? 0,
          showSizeChanger: false,
          onChange: setPage,
        }}
      />
    </Space>
  )
}

function ExchangesTab({ userId }: { userId: string }) {
  const [page, setPage] = useState(1)
  const { data, isFetching } = useOlaFarmExchanges(userId, {
    limit: HISTORY_PAGE_SIZE,
    offset: (page - 1) * HISTORY_PAGE_SIZE,
  })
  const columns: TableColumnsType<OlaFarmExchange> = [
    { title: 'Lúc', dataIndex: 'createdAt', render: (v: string) => formatDateTime(v) },
    { title: 'KEN trừ', dataIndex: 'ken', align: 'right', render: (v: number) => formatCount(v) },
    { title: 'Kim cương nhận', dataIndex: 'diamonds', align: 'right', render: (v: number) => formatCount(v) },
    { title: 'Tỉ giá', dataIndex: 'kenPerDiamond', align: 'right', render: (v: number) => `${formatCount(v)} KEN/viên` },
    { title: 'KEN còn', dataIndex: 'kenAfter', align: 'right', render: (v: number) => formatCount(v) },
    { title: 'Kim cương sau', dataIndex: 'diamondsAfter', align: 'right', render: (v: number) => formatCount(v) },
  ]
  return (
    <Table<OlaFarmExchange>
      size="small"
      rowKey="orderId"
      columns={columns}
      dataSource={data?.items}
      loading={isFetching}
      locale={{ emptyText: 'Chưa đổi KEN lần nào' }}
      pagination={{
        current: page,
        pageSize: HISTORY_PAGE_SIZE,
        total: data?.total ?? 0,
        showSizeChanger: false,
        onChange: setPage,
      }}
    />
  )
}

interface OlaFarmDetailDrawerProps {
  userId: string | null
  onClose: () => void
}

export function OlaFarmDetailDrawer({ userId, onClose }: OlaFarmDetailDrawerProps) {
  const { message, modal } = App.useApp()
  const { data, isFetching, error } = useOlaFarm(userId)
  const [action, setAction] = useState<OlaFarmAction | null>(null)
  const block = useBlockOlaFarm()
  const summary = data?.summary

  function unblock() {
    if (!userId) return
    modal.confirm({
      title: 'Bỏ chặn nông trại?',
      content: 'Người chơi vào lại nông trại được ngay.',
      okText: 'Bỏ chặn',
      cancelText: 'Huỷ',
      onOk: async () => {
        try {
          await block.mutateAsync({ userId, payload: null })
          message.success('Đã bỏ chặn')
        } catch (err) {
          message.error(errorMessage(err, 'Bỏ chặn thất bại'))
        }
      },
    })
  }

  return (
    <Drawer
      open={!!userId}
      onClose={onClose}
      size={DRAWER_SIZE}
      title="Nông trại"
      destroyOnHidden
      extra={
        summary ? (
          <Space>
            <Button onClick={() => setAction('adjust')}>Cộng/trừ xu, kim cương</Button>
            <Button danger onClick={() => setAction('reset')}>
              Đặt lại
            </Button>
            {summary.blocked ? (
              <Button onClick={unblock} loading={block.isPending}>
                Bỏ chặn
              </Button>
            ) : (
              <Button danger type="primary" onClick={() => setAction('block')}>
                Chặn
              </Button>
            )}
          </Space>
        ) : null
      }
    >
      {isFetching && !data ? (
        <div style={{ textAlign: 'center', padding: 60 }}>
          <Spin />
        </div>
      ) : !data || !summary || !userId ? (
        <Empty description={error ? errorMessage(error, 'Không tải được nông trại') : 'Không có dữ liệu'} />
      ) : (
        <Space orientation="vertical" size={16} style={{ width: '100%' }}>
          {summary.blocked ? (
            <Alert
              type="error"
              showIcon
              message={`Đang bị chặn từ ${formatDateTime(summary.blockedAt)}`}
              description={summary.blockedReason}
            />
          ) : null}
          <Descriptions size="small" bordered column={2}>
            <Descriptions.Item label="Người chơi" span={2}>
              <UserBriefCell user={summary.user} />
            </Descriptions.Item>
            <Descriptions.Item label="Level">
              {summary.level} ({formatCount(summary.xp)} XP)
            </Descriptions.Item>
            <Descriptions.Item label="KEN đã đổi">{formatCount(summary.kenSpent)}</Descriptions.Item>
            <Descriptions.Item label="Xu">{formatCount(summary.coins)}</Descriptions.Item>
            <Descriptions.Item label="Kim cương">{formatCount(summary.diamonds)}</Descriptions.Item>
            <Descriptions.Item label="Chơi gần nhất">{formatDateTime(summary.lastPlayedAt)}</Descriptions.Item>
            <Descriptions.Item label="Tạo lúc">{formatDateTime(summary.createdAt)}</Descriptions.Item>
            <Descriptions.Item label="Lượt chơi lại / phiên bản">
              {data.epoch} / {data.revision}
            </Descriptions.Item>
            <Descriptions.Item label="Số liệu tính tới">{formatDateTime(data.settledAt)}</Descriptions.Item>
          </Descriptions>
          <Tabs
            destroyOnHidden
            items={[
              { key: 'farm', label: 'Nông trại', children: <FarmContent farm={data} /> },
              { key: 'operations', label: 'Lịch sử thao tác', children: <OperationsTab userId={userId} /> },
              { key: 'exchanges', label: 'Đổi KEN', children: <ExchangesTab userId={userId} /> },
              {
                key: 'raw',
                label: 'Dữ liệu gốc',
                children: (
                  <pre style={{ maxHeight: 480, overflow: 'auto', fontSize: 12, background: '#fafafa', padding: 12 }}>
                    {JSON.stringify(data.state, null, 2)}
                  </pre>
                ),
              },
            ]}
          />
          <OlaFarmActionModal action={action} farm={summary} onClose={() => setAction(null)} />
        </Space>
      )}
    </Drawer>
  )
}
