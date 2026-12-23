import { useSearchParams } from 'react-router-dom'
import { Card, Tabs } from 'antd'
import { OlaFarmPlayersTab } from './OlaFarmPlayersTab'
import { OlaFarmSettingsTab } from './OlaFarmSettingsTab'
import { OlaFarmStatsTab } from './OlaFarmStatsTab'
import { TAB_KEYS } from './constants'

type TabKey = (typeof TAB_KEYS)[number]

export function OlaFarmPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const activeKey: TabKey = TAB_KEYS.includes(tabParam as TabKey) ? (tabParam as TabKey) : 'stats'

  function changeTab(key: string) {
    setSearchParams(key === 'stats' ? {} : { tab: key }, { replace: true })
  }

  return (
    <Card>
      <Tabs
        activeKey={activeKey}
        onChange={changeTab}
        destroyOnHidden
        items={[
          { key: 'stats', label: 'Thống kê', children: <OlaFarmStatsTab /> },
          { key: 'players', label: 'Người chơi', children: <OlaFarmPlayersTab /> },
          { key: 'settings', label: 'Cài đặt', children: <OlaFarmSettingsTab /> },
        ]}
      />
    </Card>
  )
}
