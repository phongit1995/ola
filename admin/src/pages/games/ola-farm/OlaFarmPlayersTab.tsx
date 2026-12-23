import { useState } from 'react'
import { Button, Input, Select, Space, Table, Tag, Tooltip, type TableColumnsType } from 'antd'
import { UserBriefCell } from '@/components/UserBriefCell'
import { useDebounce } from '@/hooks/useDebounce'
import { formatCount, formatDateTime } from '@/lib/format'
import type { OlaFarmListItem, OlaFarmSort } from '@/types'
import { OlaFarmDetailDrawer } from './OlaFarmDetailDrawer'
import { BLOCK_FILTER_OPTIONS, PAGE_SIZE, SORT_OPTIONS } from './constants'
import { useOlaFarms } from './useOlaFarmQueries'

type BlockFilter = (typeof BLOCK_FILTER_OPTIONS)[number]['value']

export function OlaFarmPlayersTab() {
  const [search, setSearch] = useState('')
  const [block, setBlock] = useState<BlockFilter>('all')
  const [sort, setSort] = useState<OlaFarmSort>('lastPlayed')
  const [page, setPage] = useState(1)
  const [openUser, setOpenUser] = useState<string | null>(null)
  const query = useDebounce(search.trim())

  const { data, isFetching } = useOlaFarms({
    q: query || undefined,
    blocked: block === 'all' ? undefined : block === 'blocked',
    sort,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  })

  const columns: TableColumnsType<OlaFarmListItem> = [
    {
      title: 'Người chơi',
      key: 'user',
      render: (_, row) => (
        <UserBriefCell
          user={row.user}
          badge={
            row.blocked ? (
              <Tooltip title={row.blockedReason}>
                <Tag color="red">Bị chặn</Tag>
              </Tooltip>
            ) : null
          }
        />
      ),
    },
    { title: 'Level', dataIndex: 'level', width: 80, align: 'right' },
    { title: 'Xu', dataIndex: 'coins', width: 120, align: 'right', render: (v: number) => formatCount(v) },
    { title: 'Kim cương', dataIndex: 'diamonds', width: 110, align: 'right', render: (v: number) => formatCount(v) },
    {
      title: 'KEN đã đổi',
      dataIndex: 'kenSpent',
      width: 120,
      align: 'right',
      render: (v: number) => (v ? formatCount(v) : '—'),
    },
    { title: 'Chơi gần nhất', dataIndex: 'lastPlayedAt', width: 160, render: (v: string) => formatDateTime(v) },
    { title: 'Tạo lúc', dataIndex: 'createdAt', width: 160, render: (v: string) => formatDateTime(v) },
    {
      title: '',
      key: 'open',
      width: 90,
      render: (_, row) => (
        <Button size="small" onClick={() => setOpenUser(row.user.id)}>
          Xem
        </Button>
      ),
    },
  ]

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder="Username, tên hoặc id người dùng"
          style={{ width: 300 }}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
        />
        <Select
          style={{ width: 170 }}
          value={block}
          options={[...BLOCK_FILTER_OPTIONS]}
          onChange={(value) => {
            setBlock(value)
            setPage(1)
          }}
        />
        <Select
          style={{ width: 200 }}
          value={sort}
          options={SORT_OPTIONS}
          onChange={(value) => {
            setSort(value)
            setPage(1)
          }}
        />
      </Space>
      <Table<OlaFarmListItem>
        rowKey={(row) => row.user.id}
        columns={columns}
        dataSource={data?.items}
        loading={isFetching}
        scroll={{ x: 1000 }}
        onRow={(row) => ({ onDoubleClick: () => setOpenUser(row.user.id) })}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total: data?.total ?? 0,
          showSizeChanger: false,
          showTotal: (total) => `${formatCount(total)} nông trại`,
          onChange: setPage,
        }}
      />
      <OlaFarmDetailDrawer userId={openUser} onClose={() => setOpenUser(null)} />
    </Space>
  )
}
