# Hiển thị giá tiền và số

Trang này ghi cách game viết xu, kim cương, KEN và số lượng lên màn hình: hàm nào viết số, dùng ở đâu, và chỗ nào đang lỗi. Con số giá thì xem [Chỉ số game](../chi-so/README.md). Cách viết số trong bộ tài liệu đó (`1.250`) là quy ước của tài liệu, không phải cách game hiển thị.

Cập nhật ngày 21/12/2026.

## Một cách viết số

Cả game viết số theo ngôn ngữ đang chạy (`?lang=`, xem [README](../../README.md#ngôn-ngữ-vien)):

| Số | Tiếng Việt | Tiếng Anh |
| --- | --- | --- |
| 1000 | `1.000` | `1,000` |
| 12500 | `12.500` | `12,500` |
| 3080000 | `3.080.000` | `3,080,000` |

- Số đứng một mình (giá trên nút, số trên thẻ, HUD): gọi `format(n)` ở [Format.ts](../../assets/farm/scripts/core/Format.ts).
- Số nằm trong câu: truyền thẳng số vào `t(key, { coins: 1000 })`, [I18n.ts](../../assets/farm/scripts/core/i18n/I18n.ts) tự thêm dấu phân cách. Đừng gọi `format` trước rồi mới truyền.
- `formatWallet` (luôn dùng dấu phẩy) đã bỏ.
- Game không rút gọn kiểu `1K`, `12,5K` hay `1,2M`.

## Chỗ nào dùng cách nào

Cột "Giá lớn nhất" lấy từ [economy.json](../../assets/farm/bundles/farm-town/economy.json) hiện tại. Nó cho biết chỗ đó thực tế phải chứa số dài bao nhiêu.

| Nơi hiển thị | Cách viết | Giá lớn nhất | Code |
| --- | --- | --- | --- |
| HUD: số xu, số kim cương | `format` | — | [HudView.ts](../../assets/farm/scripts/ui/hud/HudView.ts) |
| HUD: nút Kho (tổng số món) | `format` | — | [HudView.ts](../../assets/farm/scripts/ui/hud/HudView.ts) |
| Hộp mua đất: giá, số dư, còn thiếu | `format` | 3.080.000 (ruộng cuối) | [LandPurchaseView.ts](../../assets/farm/scripts/ui/land/LandPurchaseView.ts) |
| Bảng Danh sách ô: "Mua đất · … xu" | `format` | 3.080.000 | [MenuPanels.ts](../../assets/farm/scripts/ui/menu/MenuPanels.ts) |
| Bảng Thêm xu: số xu mỗi gói | `format` | — | [MenuPanels.ts](../../assets/farm/scripts/ui/menu/MenuPanels.ts) |
| Kho: giá bán, số lượng, tiền nhận, thống kê, số trên thẻ | `format` | giá bán 960 | [InventoryPanel.ts](../../assets/farm/scripts/ui/inventory/InventoryPanel.ts), [StockCardView.ts](../../assets/farm/scripts/ui/inventory/StockCardView.ts), [InventoryBodyView.ts](../../assets/farm/scripts/ui/inventory/InventoryBodyView.ts) |
| Form đổi KEN sang kim cương | `format` | — | [GemExchangePanel.ts](../../assets/farm/scripts/ui/menu/GemExchangePanel.ts) |
| Ô hàng chờ nhà máy: giá mở ô | `format` | 320 | [FactoryQueueSlotView.ts](../../assets/farm/scripts/ui/production/FactoryQueueSlotView.ts) |
| Nhà máy: giá xong ngay (kim cương) dưới từng món | `format` | — | [FactoryPanel.ts](../../assets/farm/scripts/ui/production/FactoryPanel.ts) |
| Bong bóng ô đất: giá xong ngay (kim cương) | `format` | — | [PlotBubbles.ts](../../assets/farm/scripts/map/crops/PlotBubbles.ts) |
| Thẻ Shop: giá xây máy, xây chuồng; "Còn thiếu … xu" | `format` | 44.000 (máy), 22.000 (chuồng) | [ShopPanel.ts](../../assets/farm/scripts/ui/shop/ShopPanel.ts), [ShopCardView.ts](../../assets/farm/scripts/ui/shop/ShopCardView.ts) |
| Bảng chuồng: giá mở ô, giá mua con, giá xong ngay, nút "Xây chuồng + … · … xu" | `format` | 180 (ô), 600 (con) | [LivestockPanel.ts](../../assets/farm/scripts/ui/livestock/LivestockPanel.ts) |
| Ô chọn giống: giá hạt | `format` | 220 | [SeedTileView.ts](../../assets/farm/scripts/ui/crops/SeedTileView.ts) |
| Danh sách máy, nguồn nguyên liệu: "Xây · … xu", "Chưa mua · … xu" | trong câu | 44.000 | [ProductionBrowser.ts](../../assets/farm/scripts/ui/production/ProductionBrowser.ts) |
| Thông báo (toast) khi mua, mở ô, xây: "Cần 1.000 xu để mở ô.", "Đã mở ô thứ 3 · −200 xu" | trong câu | 3.080.000 | [FarmGame.ts](../../assets/farm/scripts/core/FarmGame.ts) |
| Thông báo khi bán: "Đã bán … · +… xu" | `format` | — | [FarmGame.ts](../../assets/farm/scripts/core/FarmGame.ts) |
| Thông báo khi đổi gói xu: "+… xu · −… kim cương" | trong câu | — | [FarmGame.ts](../../assets/farm/scripts/core/FarmGame.ts) |

## Ô hàng chờ nhà máy

Mỗi ô chưa mở luôn hiện giá mở ô (kèm icon xu) ở nửa dưới. Nửa trên có 3 kiểu:

| Kiểu | Khi nào | Nửa trên |
| --- | --- | --- |
| Mua được ngay | Ô kế tiếp và đã đủ level | Dấu `+` màu xanh; bấm để mua |
| Chưa tới lượt | Đủ level nhưng còn ô trước chưa mua | Icon ổ khóa |
| Chưa đủ level | Level người chơi thấp hơn level của ô | Chữ `Lv 25`, không có ổ khóa |

Hiện chỉ Máy thức ăn có mốc level cho ô chờ (5/10/15/20); các máy khác đều level 1 ([06](../chi-so/06-nha-may.md)).

Đã thử giá 1.000 / 12.500 / 150.000 / 1.250.000 ở 3 cỡ màn (điện thoại dọc, ngang, máy tính). Giá chỉ đổi trong bộ nhớ trang, không đổi config:

- Từ 1 đến 5 chữ số (`1.000`, `12.500`) vừa ô.
- Từ 6 chữ số (`150.000`, `1.250.000`), chữ bị thu nhỏ (Label để chế độ SHRINK) và **đè lên icon xu**.
- Giá ô chờ hiện cao nhất 320, nên khi chơi thật chưa gặp lỗi này.

## Còn để ngỏ

- **Ô nhỏ không rút gọn.** Ô hàng chờ đè lên icon xu từ 6 chữ số. Giá cao nhất hiện nay là 320 nên khi chơi chưa gặp. Nếu sau này nâng giá, dưới 10.000 viết đủ, từ 10.000 viết `12,5K`, `150K`, `1,25M`.
- **Ô chưa đủ level** vẫn hiện giá kèm `Lv 25`.
