import { useMemo, useState } from 'react'
import { Card, Col, Empty, Row, Space, Spin, Statistic, Typography } from 'antd'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { DateRangeFilter } from '@/components/DateRangeFilter'
import { isoDaysAgo, toIsoRange } from '@/lib/dateRange'
import { formatCount } from '@/lib/format'
import { useOlaFarmStats } from './useOlaFarmQueries'
import { signed } from './utils'

export function OlaFarmStatsTab() {
  const [from, setFrom] = useState(() => isoDaysAgo(29))
  const [to, setTo] = useState(() => isoDaysAgo(0))
  const params = useMemo(() => toIsoRange(from, to), [from, to])
  const { data, isFetching } = useOlaFarmStats(params)

  const tiles = data
    ? [
        { title: 'Nông trại', value: formatCount(data.overview.farms) },
        { title: 'Đang chơi trong kỳ', value: formatCount(data.overview.activeFarms) },
        { title: 'Mới tạo trong kỳ', value: formatCount(data.overview.newFarms) },
        { title: 'Đang bị chặn', value: formatCount(data.overview.blockedFarms) },
        { title: 'Xu đang có (tổng)', value: formatCount(data.overview.coins) },
        { title: 'Kim cương đang có (tổng)', value: formatCount(data.overview.diamonds) },
        { title: 'KEN đã đổi trong kỳ', value: formatCount(data.overview.kenExchanged) },
        {
          title: 'Kim cương đổi được',
          value: formatCount(data.overview.diamondsExchanged),
          note: `${formatCount(data.overview.exchanges)} lần, ${formatCount(data.overview.exchangeUsers)} người`,
        },
        {
          title: 'Admin sửa số dư',
          value: `${formatCount(data.overview.adminEdits)} lần`,
          note: `Xu ${signed(data.overview.adminCoins)}, kim cương ${signed(data.overview.adminDiamonds)}`,
        },
      ]
    : []

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <DateRangeFilter from={from} to={to} onFromChange={setFrom} onToChange={setTo} />
      {isFetching && !data ? (
        <div style={{ textAlign: 'center', padding: 60 }}>
          <Spin />
        </div>
      ) : !data ? (
        <Empty description="Không tải được thống kê" />
      ) : (
        <>
          <Row gutter={[16, 16]}>
            {tiles.map((tile) => (
              <Col key={tile.title} xs={12} md={8} xl={6}>
                <Card size="small" style={{ height: '100%' }}>
                  <Statistic title={tile.title} value={tile.value} />
                  {'note' in tile ? <Typography.Text type="secondary">{tile.note}</Typography.Text> : null}
                </Card>
              </Col>
            ))}
          </Row>
          <Card size="small" title="Người chơi theo ngày">
            <ResponsiveContainer width="100%" height={300}>
              <ComposedChart data={data.daily} margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis dataKey="date" fontSize={12} />
                <YAxis fontSize={12} allowDecimals={false} />
                <RTooltip formatter={(value) => formatCount(Number(value))} />
                <Legend />
                <Bar dataKey="newFarms" name="Mới tạo" fill="#52c41a" radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="activeFarms" name="Đang chơi" stroke="#2563eb" strokeWidth={2} />
              </ComposedChart>
            </ResponsiveContainer>
          </Card>
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <Card size="small" title="Đổi KEN sang kim cương theo ngày">
                <ResponsiveContainer width="100%" height={280}>
                  <ComposedChart data={data.daily} margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                    <XAxis dataKey="date" fontSize={12} />
                    <YAxis yAxisId="ken" fontSize={12} />
                    <YAxis yAxisId="diamonds" orientation="right" fontSize={12} />
                    <RTooltip formatter={(value) => formatCount(Number(value))} />
                    <Legend />
                    <Bar yAxisId="ken" dataKey="kenExchanged" name="KEN" fill="#faad14" radius={[4, 4, 0, 0]} />
                    <Line
                      yAxisId="diamonds"
                      type="monotone"
                      dataKey="diamondsExchanged"
                      name="Kim cương"
                      stroke="#13c2c2"
                      strokeWidth={2}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </Card>
            </Col>
            <Col xs={24} lg={12}>
              <Card size="small" title="Số nông trại theo level">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={data.levels} margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                    <XAxis dataKey="level" fontSize={12} />
                    <YAxis fontSize={12} allowDecimals={false} />
                    <RTooltip
                      formatter={(value) => [`${formatCount(Number(value))} nông trại`, 'Số lượng']}
                      labelFormatter={(level) => `Level ${level}`}
                    />
                    <Bar dataKey="farms" name="Nông trại" fill="#722ed1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Card>
            </Col>
          </Row>
        </>
      )}
    </Space>
  )
}
