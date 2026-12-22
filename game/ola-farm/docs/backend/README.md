# Back end Ola Farm

Trạng thái (21/12/2026): **đã viết xong, chưa phát hành**. Khi mở từ Ola, nông trại được lưu theo tài khoản trên server Go của Ola; server quyết định xu, kim cương, kho, XP, thời gian và vị trí công trình. Mở game độc lập (Editor, `npm start`, không có tài khoản) vẫn chơi bằng bản lưu trên máy như trước.

| Tài liệu | Nội dung |
| --- | --- |
| [03 · Dữ liệu và giao dịch](03-data-and-transactions.md) | Bảng, khoá, thời gian, chống gửi lặp, đổi KEN. |
| [04 · API](04-api-contract.md) | Endpoint, dữ liệu gửi/nhận, mã lỗi. |
| [05 · Client](05-client-sync-and-migration.md) | Cách game hiện ngay thao tác rồi đồng bộ, mất mạng, chơi hai máy. |
| 01, 02, 06, 07, 08 | Kế hoạch cũ cho bản Node/Fastify độc lập. Chỉ để tham khảo, **không** mô tả thứ đang chạy. |

## Code nằm ở đâu

| Phần | Đường dẫn |
| --- | --- |
| Luật chơi bản Go | `server/internal/game/games/farm/` |
| API, giao dịch, đổi KEN | `server/internal/modules/ola-farm/` |
| Công tắc `ola_farm` | `server/internal/modules/setting/setting.farm.go` |
| API admin (xem, sửa, chặn, thống kê) | `server/internal/modules/admin/ola-farm/`, thao tác ghi ở `server/internal/modules/ola-farm/farm.admin.go` |
| Tên tiếng Việt cho admin | `server/internal/game/games/farm/names.gen.json` (do `server:data` xuất) |
| Migration | `server/cmd/migrations/postgres/20261221000001_add_ola_farm.*.sql`, `20261222000001_add_ola_farm_admin.*.sql` |
| Đồng bộ phía game | `assets/farm/scripts/core/online/` |
| Gọi API, token Ola | `assets/farm/scripts/app/services/FarmApi.ts`, `OlaBridge.ts` |
| Trang admin | `admin/src/pages/games/ola-farm/` |

## Đổi luật hoặc chỉ số game

Luật có hai bản: TypeScript trong game và Go trên server. Giá và chỉ số chỉ có một nguồn là các file cấu hình của game; server dùng bản xuất ra `catalog.gen.json`.

1. Sửa cấu hình hoặc luật TypeScript. Nếu đổi **luật** thì sửa cả bản Go tương ứng.
2. `npm run server:data` trong `game/ola-farm` để xuất lại số liệu, tên hiển thị cho admin (`names.gen.json`) và các ván mẫu (`testdata/parity.json`). Đổi tên không làm đổi mã chỉ số.
3. `go test ./internal/game/games/farm` trong `server` chạy lại các ván mẫu; lệch một bước là báo lỗi.
4. `pnpm -C game build:farm` rồi commit cả ba phần cùng nhau.

**Không bỏ id cũ** (cây, món, máy, con vật, chuồng, vị trí nhà): nông trại của người chơi còn dùng thì server không mở được. `server:data` sẽ từ chối; muốn ngừng một thứ thì khoá nó bằng level.

`npm run verify` có bước `server:check`, sẽ báo nếu quên bước 2.

Mỗi bộ chỉ số có một mã (`catalogVersion`). Game và server khác mã thì server từ chối và game yêu cầu tải lại, nên không có chuyện người chơi thấy giá này mà bị trừ giá khác.

## Phát hành

Thứ tự:

1. Chạy migration `20261221000001_add_ola_farm` và `20261222000001_add_ola_farm_admin`.
2. Cập nhật `api`.
3. Cập nhật `game-web` ngay sau đó (bản build mới và `infra/game/nginx.conf`).
4. `admin` cập nhật sau `api` (trang Nông trại gọi API admin mới). `web`, `mobile` lúc nào cũng được: chỉ thêm tên giao dịch KEN.

Giữa bước 2 và 3 người đang mở bản cũ vẫn chơi bản lưu trên máy. Các lần sau, nếu mã chỉ số đổi thì `api` và `game-web` phải cập nhật sát nhau; trong khoảng lệch người chơi thấy "Đã có bản mới" và phải tải lại.

Cần đúng ba điều ở nginx của `game-web`: chuyển `/api/v1/ola-farm/` sang `http://api:8080`, giữ `Host` là `$http_host` (API trả 403 khi `Origin` khác `Host`), và chung mạng Docker với `api`. Nếu bật lại lớp chữ ký `ApiGuardMiddleware`, phải cho qua `/api/v1/ola-farm` vì game không giữ khoá ký; các route này đã kiểm tra token đăng nhập.

## Vận hành

Admin → Trò chơi → **Nông trại**, có ba tab.

**Thống kê** theo khoảng ngày (tính theo giờ Việt Nam): số nông trại, số đang chơi, mới tạo, bị chặn, tổng xu và kim cương đang có, KEN đã đổi, số lần admin sửa số dư, biểu đồ theo ngày và số nông trại theo level. "Đang chơi" đếm nông trại có thao tác chơi, chơi lại hoặc đổi KEN; thao tác chơi chỉ giữ 30 ngày nên khoảng xa hơn sẽ thiếu.

**Người chơi**: tìm theo username, tên hoặc id; lọc bị chặn; sắp theo lần chơi gần nhất, level, xu, kim cương, KEN đã đổi. Bấm **Xem** để mở chi tiết:

- Đất đang trồng, chuồng, máy, kho (tên tiếng Việt), số liệu tính tới lúc mở.
- Lịch sử thao tác (lọc theo loại, có tên admin và lý do), lịch sử đổi KEN, dữ liệu gốc dạng JSON.
- **Cộng/trừ xu, kim cương**: bắt buộc ghi lý do, không trừ quá số đang có.
- **Đặt lại**: nông trại về lúc mới bắt đầu; tuỳ chọn giữ kim cương. Thưởng lên level đã nhận không được nhận lại.
- **Chặn / Bỏ chặn**: người bị chặn không mở, chơi hay đổi KEN được, game báo "Tài khoản tạm khoá nông trại". Tiến độ giữ nguyên.

Sửa số dư và đặt lại đi qua cùng khoá và cùng bước tính thời gian như lệnh của người chơi, tăng `revision` (đặt lại tăng cả `epoch`). Máy đang mở nông trại sẽ nhận bản mới ở thao tác kế tiếp và thấy câu "Nông trại vừa được chơi trên thiết bị khác". Thao tác admin không đổi "Chơi gần nhất". Mỗi lần sửa có một dòng `farm_operations` loại `admin_edit`/`admin_reset` kèm `admin_id` và `note`, giữ mãi; nhật ký admin chung cũng ghi lại.

Tab **Cài đặt**:

- **Mở nông trại** (mặc định bật): tắt để bảo trì. Người đang chơi thấy thông báo ở thao tác kế tiếp, tiến độ vẫn giữ.
- **Đổi KEN sang kim cương** (mặc định **tắt**): bật thì người chơi dùng KEN thật. Tỉ giá trong `economy.json` (`kenExchange.kenPerDiamond`).

Mỗi lần đổi KEN có một dòng `farm_ken_exchanges` trỏ tới `ken_transactions` loại `FARM_DIAMONDS`. Kiểm tra đối soát, kết quả đúng là không có dòng nào:

```sql
SELECT e.order_id, e.ken, t.amount
FROM farm_ken_exchanges e
JOIN ken_transactions t ON t.id = e.ken_transaction_id
WHERE t.type <> 'FARM_DIAMONDS' OR t.user_id <> e.user_id OR t.amount <> e.ken;

SELECT t.id FROM ken_transactions t
LEFT JOIN farm_ken_exchanges e ON e.ken_transaction_id = t.id
WHERE t.type = 'FARM_DIAMONDS' AND e.order_id IS NULL;
```

## Kiểm thử

| Lệnh | Kiểm tra |
| --- | --- |
| `go test ./internal/game/games/farm` | Luật Go khớp luật TypeScript qua các ván mẫu. |
| `OLA_FARM_TEST_DSN=… go test -race ./internal/modules/ola-farm` | Giao dịch, gửi lặp, hai máy, đổi KEN đồng thời trên PostgreSQL thật. Cần database thử đã migrate; thiếu biến này thì test tự bỏ qua. |
| `npm run verify` (trong `game/ola-farm`) | Toàn bộ kiểm tra game, gồm `tests/online-session.test.ts` về đồng bộ và mất mạng. |

## Chưa có

- Nhập bản lưu cũ trên máy vào tài khoản: không làm, vì không xác minh được số xu và kim cương trong đó. Bản lưu cũ vẫn nằm trên máy, không bị xoá.
- Bạn bè, đơn hàng, chợ, bảng xếp hạng.
