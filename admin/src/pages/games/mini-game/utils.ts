import type {
  AdminGameMatch,
  AdminGameMatchPlayer,
  AppSetting,
  CreateMiniGameRequest,
  OlaFarmSetting,
  UpdateMiniGameRequest,
} from '@/types'
import { DEFAULT_OLA_FARM_SETTING, GAME_ID_LABEL, OLA_FARM_SETTING_KEY } from './constants'

export function toUpdateMiniGameRequest(values: CreateMiniGameRequest): UpdateMiniGameRequest {
  return {
    name: values.name,
    description: values.description,
    iconUrl: values.iconUrl,
    gameUrl: values.gameUrl,
    isEnabled: values.isEnabled,
    sortOrder: values.sortOrder,
  }
}

export function gameLabel(gameId: string, names?: Record<string, string>) {
  return names?.[gameId] ?? GAME_ID_LABEL[gameId] ?? gameId
}

export function matchPlayers(match: AdminGameMatch): AdminGameMatchPlayer[] {
  if (match.players?.length) return match.players
  return [match.player0, match.player1].flatMap((user, seat) => (user ? [{ user, seat }] : []))
}

export function placeLabel(place: number, playerCount: number): string {
  if (place === 1) return 'Nhất'
  if (place === playerCount) return 'Bét'
  if (place === 2) return 'Nhì'
  if (place === 3) return 'Ba'
  return `Hạng ${place}`
}

export function olaFarmSetting(settings: AppSetting[] | undefined): OlaFarmSetting {
  const stored = settings?.find((item) => item.key === OLA_FARM_SETTING_KEY)?.value as
    | Partial<OlaFarmSetting>
    | undefined
  return {
    enabled: stored?.enabled ?? DEFAULT_OLA_FARM_SETTING.enabled,
    kenExchangeEnabled: stored?.kenExchangeEnabled ?? DEFAULT_OLA_FARM_SETTING.kenExchangeEnabled,
  }
}
