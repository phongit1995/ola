import type { AppSetting, OlaFarmOperation, OlaFarmSetting } from '@/types'
import { ACTION_LABELS, DEFAULT_OLA_FARM_SETTING, OLA_FARM_SETTING_KEY } from './constants'

export function olaFarmSetting(settings: AppSetting[] | undefined): OlaFarmSetting {
  const stored = settings?.find((item) => item.key === OLA_FARM_SETTING_KEY)?.value as
    | Partial<OlaFarmSetting>
    | undefined
  return {
    enabled: stored?.enabled ?? DEFAULT_OLA_FARM_SETTING.enabled,
    kenExchangeEnabled: stored?.kenExchangeEnabled ?? DEFAULT_OLA_FARM_SETTING.kenExchangeEnabled,
  }
}

export function summarizeActions(actions: OlaFarmOperation['actions']): string {
  const counts = new Map<string, number>()
  for (const action of actions ?? []) counts.set(action.type, (counts.get(action.type) ?? 0) + 1)
  return [...counts]
    .map(([type, count]) => `${ACTION_LABELS[type] ?? type}${count > 1 ? ` ×${count}` : ''}`)
    .join(', ')
}

export function signed(value: number): string {
  return value > 0 ? `+${value.toLocaleString('vi-VN')}` : value.toLocaleString('vi-VN')
}
