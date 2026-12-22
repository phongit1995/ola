export interface OlaFarmUser {
  id: string
  username: string
  fullName: string
  avatar: string
}

export interface OlaFarmListItem {
  user: OlaFarmUser
  level: number
  xp: number
  coins: number
  diamonds: number
  kenSpent: number
  blocked: boolean
  blockedAt?: string
  blockedReason?: string
  createdAt: string
  lastPlayedAt: string
}

export type OlaFarmSort = 'lastPlayed' | 'level' | 'coins' | 'diamonds' | 'kenSpent' | 'created'

export interface OlaFarmListParams {
  q?: string
  blocked?: boolean
  sort?: OlaFarmSort
  limit?: number
  offset?: number
}

export interface OlaFarmPlot {
  id: number
  level: number
  crop?: string
  readyAt?: string
  ready: boolean
}

export interface OlaFarmPen {
  plot: number
  name: string
  animal: string
  animals: number
  capacity: number
  working: number
  ready: number
}

export interface OlaFarmMachine {
  id: number
  name: string
  buildingId: string
  capacity: number
  job?: { name: string; readyAt: string; ready: boolean }
  waiting: string[]
  tray: string[]
}

export interface OlaFarmItem {
  key: string
  name: string
  quantity: number
}

export interface OlaFarmDetail {
  summary: OlaFarmListItem
  epoch: number
  revision: number
  catalogVersion: string
  settledAt: string
  earned: number
  harvested: number
  sold: number
  fields: { total: number; unlocked: number; planted: OlaFarmPlot[] }
  pens: OlaFarmPen[]
  machines: OlaFarmMachine[]
  inventory: OlaFarmItem[]
  state: Record<string, unknown>
}

export type OlaFarmOperationKind =
  | 'create'
  | 'actions'
  | 'restart'
  | 'exchange'
  | 'cancel_order'
  | 'admin_edit'
  | 'admin_reset'

export interface OlaFarmOperation {
  id: number
  kind: OlaFarmOperationKind
  applied: number
  errorCode?: string
  actions?: { type: string }[]
  coinsDelta: number
  diamondsDelta: number
  xpDelta: number
  coinsAfter: number
  diamondsAfter: number
  admin?: { id: string; username: string; fullName: string }
  note?: string
  createdAt: string
}

export interface OlaFarmPageParams {
  limit?: number
  offset?: number
}

export interface OlaFarmOperationParams extends OlaFarmPageParams {
  kind?: OlaFarmOperationKind
}

export interface OlaFarmExchange {
  orderId: string
  diamonds: number
  ken: number
  kenPerDiamond: number
  kenAfter: number
  diamondsAfter: number
  createdAt: string
}

export interface OlaFarmStatsParams {
  from?: string
  to?: string
}

export interface OlaFarmStats {
  overview: {
    farms: number
    blockedFarms: number
    newFarms: number
    activeFarms: number
    coins: number
    diamonds: number
    exchanges: number
    exchangeUsers: number
    kenExchanged: number
    diamondsExchanged: number
    adminEdits: number
    adminCoins: number
    adminDiamonds: number
  }
  daily: {
    date: string
    newFarms: number
    activeFarms: number
    kenExchanged: number
    diamondsExchanged: number
  }[]
  levels: { level: number; farms: number }[]
}

export interface OlaFarmAdjustRequest {
  coins: number
  diamonds: number
  note: string
}

export interface OlaFarmResetRequest {
  keepDiamonds: boolean
  note: string
}
