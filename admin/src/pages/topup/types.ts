import type { Dayjs } from 'dayjs'
import type { PlatformRules, TopupBonusTierSetting } from '@/types'

export interface TopupPromotionFormRow {
  name?: string
  range: [Dayjs, Dayjs]
  percent: number
  minAmount?: number
}

export type TopupPromotionStatus = 'upcoming' | 'running' | 'ended'

export interface TopupSettingsFormValues {
  enabled: boolean
  platforms: PlatformRules
  bankBin?: string
  accountNumber: string
  accountName?: string
  memoTemplate?: string
  sieuthicodeSecret?: string
  discordWebhookUrl?: string
  minAmount: number
  stepAmount: number
  bonusTiers?: TopupBonusTierSetting[]
  promotions?: TopupPromotionFormRow[]
  presetAmounts: string[]
}

export type TopupTab = 'display' | 'bank' | 'amounts' | 'promotions' | 'integrations'

export type TopupSettingsField = keyof TopupSettingsFormValues
