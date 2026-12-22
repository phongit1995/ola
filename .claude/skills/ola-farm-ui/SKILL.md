---
name: ola-farm-ui
description: >
  Chuẩn làm và kiểm tra giao diện game Ola Farm (`game/ola-farm`, Cocos Creator 3.8.8 + TypeScript).
  Dùng khi sửa/thêm form, popup, thẻ, ô, nút, chữ, viền bo trong game nông trại (chuồng, nhà máy,
  kho, shop, mua đất, menu, đổi xu/kim cương...), hoặc khi user nói "UI nông trại", "form nông trại",
  "bị cắt", "to quá", "xuống dòng", "viền bo chưa chuẩn", "check lại các màn nông trại". Skill nêu
  luật xếp ô (xuống dòng, không cắt ngang), cỡ chữ/nút/vùng chạm, nơi đặt số đo, các helper đã có,
  và cách chụp mọi màn để soát trước khi commit. KHÔNG dùng cho mini-game khác, web hay mobile.
---

# UI game Ola Farm

Chỉ áp dụng cho `game/ola-farm`. Không sửa mini-game khác khi đang làm việc này. Mô tả chi tiết từng màn nằm ở
`game/ola-farm/docs/cocos/farm-town-modals.md`; màn đổi thì sửa thẳng tài liệu đó, không tạo file mới.

## 1. Xếp ô, thẻ

1. **Không đủ chỗ ngang thì xuống dòng.** Trong form không cắt ngang thẻ, không để lộ nửa thẻ, nửa số giá, nửa nút.
2. **Chỉ cuộn dọc**, và chỉ khi cửa sổ quá thấp. Danh sách cuộn phải có thanh báo (`ScrollCue.attach`). Lưới ô phải
   dừng ở mép một hàng, không cắt ngang một hàng ô.
3. **Chia đều các hàng, không để một ô lẻ loi khi tránh được:** bớt một cột mà số hàng không tăng thì bớt (6 ô: 3 + 3, không phải 5 + 1 hay 4 + 2).
4. **Cỡ ô tính theo lúc đầy nhất**, để ô không phình ra co vào khi có thêm hay bớt mẻ.
5. Form được cao thêm để chứa hàng thứ hai, nhưng luôn chừa lề màn hình 24 px.
6. Màn ngang thấp: chia hai cột (danh sách bên trái, chi tiết bên phải), đừng xếp chồng.
7. Danh sách dòng (ô ruộng, công trình, công thức) xếp hai cột khi form đủ rộng: `rowColumns` trong `ui/shared/PanelRows.ts`.
8. Ngoại lệ: **Shop** và **thanh chọn hạt** là dải kéo ngang ở đáy màn hình. Muốn đổi hai chỗ này thì hỏi user trước.

Hàm xếp ô viết thuần (không import `cc`) để test bằng node:

| Hàm | File | Dùng cho |
|---|---|---|
| `queueGrid` | `ui/production/FactoryLayout.ts` | Hàng chờ nhà máy |
| `livestockLayout` | `ui/livestock/LivestockLayout.ts` | Ô con vật trong chuồng |
| `inventoryLayout`, `quickSaleList`, `formHeight` | `ui/inventory/InventoryLayout.ts` | Kho, Bán nhanh |

Form theo đơn vị thiết kế có danh sách dòng: chiều cao lấy từ `rowsHeight`, chữ mỗi dòng (tên đậm, ghi chú nhạt) lấy từ
`rowText` (`ui/shared/PanelRows.ts`). Form ít nội dung phải khai `fitHeight` để khung không trống bên dưới.

Đổi cách xếp thì thêm cỡ màn hình hoặc điều kiện vào `tests/dialog-grids.test.ts` hoặc
`tests/sale-layout.test.ts`.

## 2. Kích thước (CSS px)

| Thứ | Cỡ |
|---|---|
| Chữ nhỏ nhất | 11 |
| Vùng chạm | ít nhất 44 cao; nút được **vẽ** nhỏ hơn rồi nới bằng `ui.touchArea(...)` |
| Nút chính ở đáy form | cao 44 (78 đơn vị thiết kế) |
| Góc bo thẻ, nút, tab | 12–13; cửa sổ 34 |
| Bề ngang form trên máy 390 | 366, chừa 12 mỗi bên |
| Nút trong thẻ con vật, ô nhà máy | vẽ cao 36, chạm 44; cửa sổ quá thấp thì cao 26, chỉ ghi giá |
| Ô hàng chờ | rộng 54–84 khi xuống dòng, tối đa 88 khi đủ một hàng |
| Thẻ con vật | dọc từ 72×150; thấp từ 108×88 (ảnh bên trái, chữ bên phải) |
| Khoảng cách giữa hai ô | 8–10 |
| Khoảng cách giữa hai nhóm | 14; dòng gợi ý không được dính vào ô phía trên |

- User thích **gọn**. Phân vân giữa hai cỡ thì chọn cỡ nhỏ, miễn chữ vẫn từ 11 và chạm vẫn đủ 44.
- Hai vùng chạm không được chồng nhau. Nới vùng chạm sang chỗ không bấm được, như thân ô đang chạy.
- Dòng gợi ý phụ không đủ chỗ thì ẩn. Lý do bị khoá thì luôn phải hiện.

## 3. Khung, viền, màu

- Mọi form dùng chung khung, tiêu đề và nút X của `DialogShell.prefab`. Không tự vẽ khung khác.
- Thẻ, nút phụ, ô nhập: `art.card(...)` / `art.framed(...)` ở form theo đơn vị thiết kế; `v.skin(...)`,
  `v.action(...)`, `softFace(...)` ở form theo CSS px. Đừng gọi thẳng `art.island(...)` cho thẻ hay nút vì góc bo sẽ to
  hơn các chỗ khác. Ảnh nào vẽ góc khác `info` thì khai hệ số trong `FRAME_CORNER` (`Art.constants.ts`), không chỉnh ở từng màn.
- Thứ nổi trên bản đồ (thông báo, thanh sắp xếp, dải hạt) nhân `stripScale(...)` để máy hẹp hơn 390 vẫn đọc được.
- **Nút của ô nào nằm trong ô đó**, ở đáy, không để rời bên dưới. Cùng một việc thì mọi màn dùng cùng một nút: "Xong ngay"
  luôn vẽ bằng `layFinishNow` (`ui/shared/FinishNow.ts`), nền xanh, chữ trên, giá kèm kim cương ở dưới.
- Kim cương trên nền xanh dùng `gemOutline` (viền trắng); trên nền sáng dùng `gem`. Chữ không được chạm hai đầu bo tròn.
- Chỉ một icon xu: đồng có chữ `$`. Thông báo ngắn, thanh sắp xếp, khay hạt giống dùng nền kem/nâu nhạt như form.
- Nút xám không có viền chữ xanh: gọi `Ui.outline(label, enabled)`.
- Nút chính `green`, nút phụ `info`. Nút không bấm được thì xám đi, không đổi chỗ; nếu người chơi có thể gỡ được lý do
  (thiếu xu, kim cương, level, đầy khay) thì truyền `answers` để chạm vào có thông báo, không để nút câm.
- Màu chữ lấy từ `ui/shared/PanelPalette.constants.ts`. Giá tiền dùng `format(...)`, thời gian dùng `countdown(...)`.
- **Không tự vẽ icon hay tạo ảnh.** User tự vẽ icon; cần ảnh mới thì hỏi trước.

## 4. Chỗ đặt code

- Số đo đặt ở `*.constants.ts`, kiểu ở `*.types.ts`; `npm run structure:check` sẽ báo nếu để lẫn.
- File được test node import thì không được import `cc`.
- File script mới phải có `.meta` đi kèm (uuid mới).
- Chữ mới thêm vào cả `Strings.vi.constants.ts` và `Strings.en.constants.ts`. Tiếng Anh thường dài hơn, phải xem cả hai.
- Luật chơi có bản Go chạy song song. Sửa giao diện thì không đụng `core`.
- Màn vẽ lại liên tục: dùng lại node có sẵn, giữ vị trí đang cuộn, không tạo node mới mỗi lần vẽ.

## 5. Kiểm tra trước khi báo xong

1. Trong `game/ola-farm`: `npm run format`, `npx tsc --noEmit`, `npm run verify`.
2. Từ gốc repo: `pnpm -C game build:farm`. CI không build Cocos nên phải commit cả `game/public/ola-farm`.
3. Chụp màn, để ảnh **ngoài repo**:
   ```bash
   node .claude/skills/ola-farm-ui/scripts/capture.cjs --out <thư mục tạm>
   node .claude/skills/ola-farm-ui/scripts/capture.cjs --out <thư mục tạm> --screens pen,factory --lang en
   ```
   Mở từng `sheet-<cỡ>.jpg` ra **nhìn thật**. Màn nào nghi ngờ thì mở ảnh gốc.
4. Soát từng màn theo danh sách:
   - [ ] Không ô, thẻ, chữ, số nào bị cắt ngang
   - [ ] Không chữ đè chữ, chữ đè icon, chữ tràn khỏi nút
   - [ ] Ô không quá to so với màn hình nhỏ (320, 360)
   - [ ] Khoảng cách đều, góc bo giống các form khác
   - [ ] Đủ trạng thái: trống, đang chạy, đầy, bị khoá, thiếu nguyên liệu, thiếu tiền
   - [ ] Tiếng Anh vẫn vừa
5. Nút vừa đổi cỡ hoặc vị trí thì chạm thử thật (`page.touchscreen.tap`), không chỉ nhìn ảnh.

Bẫy build Cocos: `[...map]`, `[...set]` bị dịch sai thành mảng một phần tử, test node không bắt được; dùng `forEach` hoặc
`Array.from`. Dấu cách không ngắt (`\u00a0`) cũng vẫn bị ngắt dòng.

Bẫy khi viết script chụp: mỗi lệnh `app.act(...)` thay hẳn `app.game`, nên phải đọc lại từ `app`. Chrome chạy ngầm luôn
có `--mute-audio`, và chạy xong phải tự đóng. Nhiều file `tests/*.browser.cjs` đã cũ và hỏng sẵn; so với bản đã commit
trước khi kết luận là do mình.

Commit hay push chỉ khi user bảo, làm thẳng trên `main`, không kèm ảnh chụp.
