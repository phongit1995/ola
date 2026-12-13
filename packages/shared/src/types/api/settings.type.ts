import type { ChatBotType } from '../client/chatBot.type';
import type { GiftSettings } from './gift.type';
import type { DailyCheckinAppConfig } from './dailyCheckin.type';
import type { GiftCodeAppConfig } from './giftCode.type';
import type { MegaphoneAppConfig } from './megaphone.type';
import type { VipDayTransferConfig } from './vip.type';

export type MessagePrivacy = 'all' | 'friends';
export type MeVisibility = 'all' | 'friends';
export type CommentPrivacy = 'all' | 'friends';
export type FontSize = 'small' | 'medium' | 'large';
export type GiftWallPrivacy = 0 | 1 | 2;

export interface UserSettings {
  messagePrivacy: MessagePrivacy;
  meVisibility: MeVisibility;
  commentPrivacy: CommentPrivacy;
  showBirthday: boolean;
  showInterested: boolean;
  notifMessage: boolean;
  notifSound: boolean;
  notifMe: boolean;
  notifMoment: boolean;
  soundGame: boolean;
  soundKen: boolean;
  fontSize: FontSize;
  wallpaperUrl: string;
  giftWallPrivacy: GiftWallPrivacy;
  avatarFrameStorePrivacy: GiftWallPrivacy;
}

export type UpdateSettingsRequest = Partial<UserSettings>;

export interface TopupBankInfo {
  bankName: string;
  bankBin: string;
  accountNumber: string;
  accountName: string;
  memoTemplate: string;
}

export interface TopupBonusTier {
  minAmount: number;
  percent: number;
}

export interface TopupPromotion {
  name: string;
  startAt: string;
  endAt: string;
  percent: number;
  minAmount: number;
}

export interface TopupConfigResult {
  enabled: boolean;
  enabledMobile?: boolean;
  minAmount: number;
  stepAmount: number;
  presetAmounts: number[];
  bonusTiers?: TopupBonusTier[];
  promotions?: TopupPromotion[];
  bank?: TopupBankInfo;
}

export interface UsernameChangeTier {
  minLength: number;
  cost: number;
}

export interface ChatBotConfigResult {
  dailyLimit: number;
  bots: { type: ChatBotType; enabled: boolean }[];
}

export interface WordChainConfigResult {
  enabled: boolean;
  hintPrice: number;
  guessPrice: number;
  vipRequiredToView: boolean;
  vipRequiredToPlay: boolean;
}

export interface StoryConfigResult {
  enabled: boolean;
}

export interface MomentConfigResult {
  enabled: boolean;
  videoVipRequired?: boolean;
  musicEnabled?: boolean;
}

export interface UsernameChangeConfigResult {
  enabled: boolean;
  enabledMobile?: boolean;
  tiers: UsernameChangeTier[];
}

export interface AppConfigs {
  topup: TopupConfigResult;
  usernameChange: UsernameChangeConfigResult;
  wordChain: WordChainConfigResult;
  story: StoryConfigResult;
  chatBot: ChatBotConfigResult;
  moment: MomentConfigResult;
  gift: GiftSettings;
  megaphone: MegaphoneAppConfig;
  giftCode: GiftCodeAppConfig;
  vipDayTransfer: VipDayTransferConfig;
  dailyCheckin: DailyCheckinAppConfig;
}

export interface AppUpdateResult {
  required: boolean;
}

export interface AppConfigResult {
  version: string;
  notModified?: boolean;
  configs?: Partial<AppConfigs>;
}
