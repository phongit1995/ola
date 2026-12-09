export interface VipIconCatalogItem {
  id: string;
  vipTypeId: number;
  kenPrice: number;
}

export interface VipIconCatalogResult {
  total: number;
  items: VipIconCatalogItem[];
}

export interface VipIconInstance {
  instanceId: string;
  typeId: number;
  isLocked: boolean;
  isUsing: boolean;
  source: string;
  acquiredAt: string;
  locked?: boolean;
  expiresAt?: string | null;
}

export interface BuyVipIconResult {
  item: VipIconInstance;
  kenBalance: number;
}

export interface VipPackageItem {
  id: string;
  name: string;
  days: number;
  kenPrice: number;
  isActive: boolean;
  sortOrder: number;
}

export interface VipPackageListResult {
  total: number;
  limit: number;
  offset: number;
  items: VipPackageItem[];
}

export interface BuyVipPackageResult {
  purchaseId: string;
  packageName: string;
  days: number;
  kenSpent: number;
  kenBalance: number;
  vipEndTime: string;
}

export interface GiftVipPackageResult {
  receiverUsername: string;
  days: number;
  kenSpent: number;
  kenBalance: number;
  vipEndTime: string;
}

export interface VipDayTransferConfig {
  enabled: boolean;
  rate: number;
  minSenderDays: number;
}

export interface TransferVipDaysBody {
  toUsername: string;
  receiverDays: number;
  senderDays: number;
  password: string;
}

export interface DeleteVipIconResult {
  message: string;
  rewardDays?: number;
}

export interface BatchDeleteVipIconsResult {
  deleted: number;
  rewardDays?: number;
}

export interface TransferVipDaysResult {
  receiverUsername: string;
  senderDays: number;
  receiverDays: number;
  vipEndTime: string;
}

export interface GiftVipIconResult {
  receiverUsername: string;
  kenSpent: number;
  kenBalance: number;
}

export interface VipPurchaseHistoryItem {
  id: string;
  packageName: string;
  days: number;
  kenPrice: number;
  kenBalanceAfter: number;
  vipEndTime: string;
  source: string;
  createdAt: string;
}

export interface VipPurchaseHistoryResult {
  total: number;
  limit: number;
  offset: number;
  items: VipPurchaseHistoryItem[];
}

export interface VipTransferHistoryItem {
  id: string;
  fromUserId: string;
  fromUsername: string;
  fromFullName: string;
  toUserId: string;
  toUsername: string;
  toFullName: string;
  vipIconId: number;
  createdAt: string;
}

export interface VipTransferHistoryResult {
  total: number;
  limit: number;
  offset: number;
  items: VipTransferHistoryItem[];
}

export interface VipStoreResult {
  userId: string;
  activeTypeId: number | null;
  vipEndTime: string | null;
  days: number | null;
  privacy: number;
  total: number;
  limit: number;
  offset: number;
  asOf?: string;
  items: VipIconInstance[];
}
