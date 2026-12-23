import type { OlaFarmOperationKind, OlaFarmSetting, OlaFarmSort } from '@/types'

export const TAB_KEYS = ['stats', 'players', 'settings'] as const

export const PAGE_SIZE = 20

export const HISTORY_PAGE_SIZE = 10

export const OLA_FARM_SETTING_KEY = 'ola_farm'

export const DEFAULT_OLA_FARM_SETTING: OlaFarmSetting = { enabled: true, kenExchangeEnabled: false }

export const OLA_FARM_SWITCHES: Record<
  keyof OlaFarmSetting,
  { label: string; hint: string; onText: string; offText: string }
> = {
  enabled: {
    label: 'Mở nông trại',
    hint: 'Tắt để bảo trì. Tiến độ của người chơi vẫn được giữ.',
    onText: 'Người chơi vào lại nông trại được ngay.',
    offText: 'Người đang chơi sẽ thấy thông báo bảo trì ở thao tác tiếp theo. Tiến độ vẫn được giữ.',
  },
  kenExchangeEnabled: {
    label: 'Đổi KEN sang kim cương',
    hint: 'Chỉ trừ KEN khi mục này bật. Tỉ giá nằm trong cấu hình của game.',
    onText: 'Người chơi sẽ dùng KEN thật để đổi kim cương trong nông trại.',
    offText: 'Người chơi không đổi thêm được. Kim cương đã đổi vẫn giữ nguyên.',
  },
}

export const SORT_OPTIONS: { value: OlaFarmSort; label: string }[] = [
  { value: 'lastPlayed', label: 'Chơi gần nhất' },
  { value: 'level', label: 'Level cao nhất' },
  { value: 'coins', label: 'Nhiều xu nhất' },
  { value: 'diamonds', label: 'Nhiều kim cương nhất' },
  { value: 'kenSpent', label: 'Đổi KEN nhiều nhất' },
  { value: 'created', label: 'Mới tạo' },
]

export const BLOCK_FILTER_OPTIONS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'blocked', label: 'Đang bị chặn' },
  { value: 'active', label: 'Không bị chặn' },
] as const

export const OPERATION_KIND_META: Record<OlaFarmOperationKind, { label: string; color: string }> = {
  create: { label: 'Tạo nông trại', color: 'blue' },
  actions: { label: 'Chơi', color: 'default' },
  restart: { label: 'Chơi lại từ đầu', color: 'orange' },
  exchange: { label: 'Đổi KEN', color: 'gold' },
  cancel_order: { label: 'Huỷ đơn đổi KEN', color: 'default' },
  admin_edit: { label: 'Admin sửa số dư', color: 'purple' },
  admin_reset: { label: 'Admin đặt lại', color: 'red' },
}

export const ACTION_LABELS: Record<string, string> = {
  moveBuilding: 'Dời công trình',
  plant: 'Trồng',
  harvest: 'Thu hoạch',
  cancel: 'Huỷ cây',
  boost: 'Tăng tốc cây',
  improve: 'Nâng cấp ô đất',
  rescue: 'Nhận cứu trợ',
  dismissGuide: 'Đóng hướng dẫn',
  produce: 'Sản xuất',
  collect: 'Nhận hàng',
  collectAll: 'Nhận hết hàng',
  cancelQueued: 'Huỷ hàng chờ',
  expandQueue: 'Mở thêm ô chờ',
  boostMachine: 'Tăng tốc máy',
  buyMachine: 'Mua máy',
  sellItem: 'Bán hàng',
  setPenSpecies: 'Đổi con vật trong chuồng',
  buyAnimal: 'Mua con vật',
  buyPen: 'Mua chuồng',
  expandPen: 'Mở rộng chuồng',
  sellAnimal: 'Bán con vật',
  feedAnimals: 'Cho ăn',
  boostAnimal: 'Tăng tốc con vật',
  collectAnimals: 'Thu sản phẩm chuồng',
  buyCoins: 'Đổi kim cương lấy xu',
}
