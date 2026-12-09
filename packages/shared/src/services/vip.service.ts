import { http } from '../api/http';
import { API_PATH } from '../config/api';
import type {
  BatchDeleteVipIconsResult,
  BuyVipIconResult,
  BuyVipPackageResult,
  DeleteVipIconResult,
  GiftVipIconResult,
  GiftVipPackageResult,
  TransferVipDaysBody,
  TransferVipDaysResult,
  VipIconCatalogResult,
  VipPackageListResult,
  VipPurchaseHistoryResult,
  VipStoreResult,
  VipTransferHistoryResult,
} from '../types/api/vip.type';

export class VipService {
  static iconCatalog(): Promise<VipIconCatalogResult> {
    return http.get<VipIconCatalogResult>(API_PATH.vip.iconCatalog);
  }

  static buyIcon(shopItemId: string): Promise<BuyVipIconResult> {
    return http.post<BuyVipIconResult>(API_PATH.vip.buy, { shopItemId });
  }

  static giftIcon(
    shopItemId: string,
    toUsername: string,
    password: string,
  ): Promise<GiftVipIconResult> {
    return http.post<GiftVipIconResult>(API_PATH.vip.gift, { shopItemId, toUsername, password });
  }

  static listPackages(): Promise<VipPackageListResult> {
    return http.get<VipPackageListResult>(API_PATH.vip.packages);
  }

  static buyPackage(packageId: string): Promise<BuyVipPackageResult> {
    return http.post<BuyVipPackageResult>(API_PATH.vip.buyPackage(packageId));
  }

  static giftPackage(
    packageId: string,
    toUsername: string,
    password: string,
  ): Promise<GiftVipPackageResult> {
    return http.post<GiftVipPackageResult>(API_PATH.vip.giftPackage(packageId), {
      toUsername,
      password,
    });
  }

  static transferDays(body: TransferVipDaysBody): Promise<TransferVipDaysResult> {
    return http.post<TransferVipDaysResult>(API_PATH.vip.transferDays, body);
  }

  static store(params?: {
    limit?: number;
    offset?: number;
    asOf?: string;
    transferable?: boolean;
  }): Promise<VipStoreResult> {
    return http.get<VipStoreResult>(API_PATH.vip.store, { params });
  }

  static userStore(
    userId: string,
    params?: { limit?: number; offset?: number; asOf?: string },
  ): Promise<VipStoreResult> {
    return http.get<VipStoreResult>(API_PATH.vip.userStore(userId), { params });
  }

  static setPrivacy(privacy: number): Promise<unknown> {
    return http.put<unknown>(API_PATH.vip.storePrivacy, { privacy });
  }

  static activateIcon(instanceId: string): Promise<unknown> {
    return http.post<unknown>(API_PATH.vip.iconUse(instanceId));
  }

  static lockIcon(instanceId: string): Promise<unknown> {
    return http.post<unknown>(API_PATH.vip.iconLock(instanceId));
  }

  static unlockIcon(instanceId: string): Promise<unknown> {
    return http.post<unknown>(API_PATH.vip.iconUnlock(instanceId));
  }

  static deleteIcon(instanceId: string): Promise<DeleteVipIconResult> {
    return http.del<DeleteVipIconResult>(API_PATH.vip.iconDelete(instanceId));
  }

  static batchDeleteIcons(ids: string[]): Promise<BatchDeleteVipIconsResult> {
    return http.post<BatchDeleteVipIconsResult>(API_PATH.vip.iconBatchDelete, { ids });
  }

  static transferIcon(instanceId: string, body: { toUserId: string; password: string }): Promise<unknown> {
    return http.post<unknown>(API_PATH.vip.iconTransfer(instanceId), body);
  }

  static getHistory(params?: { limit?: number; offset?: number }): Promise<VipPurchaseHistoryResult> {
    return http.get<VipPurchaseHistoryResult>(API_PATH.vip.history, { params });
  }

  static getTransfers(params?: { limit?: number; offset?: number }): Promise<VipTransferHistoryResult> {
    return http.get<VipTransferHistoryResult>(API_PATH.vip.transfers, { params });
  }
}
