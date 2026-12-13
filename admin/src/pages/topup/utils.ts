import dayjs, { type Dayjs } from 'dayjs'
import type { PlatformRules, TopupBankSetting, TopupPromotionSetting, TopupSetting } from '@/types'
import { platformRulesOrMobile } from '@/lib/platformRules'
import { fillMemoTemplate } from '@ola/shared/lib/vietqr'
import { findBankByBin } from '@/lib/banks'
import {
  DEFAULT_BANK,
  PROMOTION_PERCENT_DEFAULT,
  TOPUP_MEMO_PREVIEW_USERNAME,
  TOPUP_SETTINGS_TAB_FIELDS,
  TOPUP_SETTINGS_TAB_ORDER,
} from './constants'
import type { TopupPromotionFormRow, TopupPromotionStatus, TopupSettingsField, TopupSettingsFormValues, TopupTab } from './types'

export function formatThousands(value: number | string | undefined) {
  return `${value ?? ''}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

export function parseThousands(value: string | undefined) {
  return Number((value ?? '').replace(/\D/g, ''))
}

export function topupPlatforms(topup: TopupSetting): PlatformRules {
  return platformRulesOrMobile(topup.platforms, topup.enabledMobile)
}

export function parsePresetAmounts(raw: string[]): number[] {
  const amounts = raw
    .map((item) => Number(String(item).replace(/\D/g, '')))
    .filter((value) => Number.isFinite(value) && value > 0)
  return [...new Set(amounts)].sort((a, b) => a - b)
}

export function topupSettingsTabOf(field: unknown): TopupTab {
  return TOPUP_SETTINGS_TAB_ORDER.find((tab) => TOPUP_SETTINGS_TAB_FIELDS[tab].includes(field as TopupSettingsField)) ?? 'display'
}

export function sameSettingValue(a: unknown, b: unknown) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
}

export function topupSettingsFormValues(topup: TopupSetting, bank: TopupBankSetting): TopupSettingsFormValues {
  return {
    enabled: topup.enabled,
    platforms: topupPlatforms(topup),
    bankBin: bank.bankBin || undefined,
    accountNumber: bank.accountNumber,
    accountName: bank.accountName,
    memoTemplate: bank.memoTemplate,
    sieuthicodeSecret: bank.sieuthicodeSecret,
    discordWebhookUrl: bank.discordWebhookUrl,
    minAmount: topup.minAmount,
    stepAmount: topup.stepAmount,
    bonusTiers: topup.bonusTiers ?? [],
    promotions: (topup.promotions ?? []).map(promotionFormRow),
    presetAmounts: topup.presetAmounts.map(String),
  }
}

export function bankAccountLabel(bin: string | undefined, accountNumber: string) {
  const bankName = bin ? (findBankByBin(bin)?.name ?? bin) : 'chưa chọn ngân hàng'
  return `${accountNumber || '(trống)'} · ${bankName}`
}

export function topupMemoPreview(template: string | undefined) {
  return fillMemoTemplate((template ?? '').trim() || DEFAULT_BANK.memoTemplate, TOPUP_MEMO_PREVIEW_USERNAME)
}

export function promotionFormRow(promotion: TopupPromotionSetting): TopupPromotionFormRow {
  return {
    name: promotion.name,
    range: [dayjs(promotion.startAt), dayjs(promotion.endAt)],
    percent: promotion.percent,
    minAmount: promotion.minAmount,
  }
}

export function newPromotionRow(): TopupPromotionFormRow {
  const day = dayjs().add(1, 'day')
  return { name: '', range: [day.startOf('day'), day.endOf('day')], percent: PROMOTION_PERCENT_DEFAULT, minAmount: 0 }
}

export function promotionPayload(rows: TopupPromotionFormRow[] | undefined): TopupPromotionSetting[] {
  return (rows ?? [])
    .map((row) => ({
      name: (row.name ?? '').trim(),
      startAt: row.range[0].startOf('minute').toISOString(),
      endAt: row.range[1].endOf('minute').toISOString(),
      percent: row.percent,
      minAmount: row.minAmount ?? 0,
    }))
    .sort((a, b) => a.startAt.localeCompare(b.startAt))
}

export function overlappingPromotions(promotions: TopupPromotionSetting[]): boolean {
  return promotions.some((promotion, i) => i > 0 && Date.parse(promotion.startAt) < Date.parse(promotions[i - 1].endAt))
}

export function promotionStatus(range: [Dayjs, Dayjs] | undefined, now: Dayjs): TopupPromotionStatus | null {
  if (range?.[0] == null || range[1] == null) return null
  if (now.isBefore(range[0])) return 'upcoming'
  return now.isBefore(range[1]) ? 'running' : 'ended'
}
