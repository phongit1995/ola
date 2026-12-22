# 04 · API

Tiền tố `/api/v1/ola-farm`, cần token đăng nhập Ola. Game gọi trên chính tên miền của nó. Phản hồi dùng khung chung của Ola: `{success, status, data, error, code, …}`. Mô tả đầy đủ có trong Swagger, nhóm Ola Farm.

| Route | Gửi | Nhận |
| --- | --- | --- |
| `POST /open` | `catalogVersion` | `snapshot`, `kenExchangeEnabled`. Tạo nông trại nếu chưa có. |
| `POST /actions` | `commandId`, `catalogVersion`, `epoch`, `revision`, `actions` (1–50) | `status`, `applied`, `errorCode`, `snapshot` |
| `POST /restart` | `commandId`, `catalogVersion`, `epoch`, `revision` | như `/actions` |
| `POST /exchanges` | `orderId`, `catalogVersion`, `diamonds`, `ken` | `orderId`, `diamonds`, `ken`, `kenAfter`, `snapshot` |
| `POST /exchanges/:orderId/settle` | `catalogVersion` | `completed`, `snapshot`. `completed: false` nghĩa là đơn chưa trả và sẽ không bao giờ bị trừ KEN nữa. |

`snapshot` gồm `epoch`, `revision`, `serverTime` (mili giây) và `state`.

## Kết quả của một lệnh

| `status` | Nghĩa |
| --- | --- |
| `ok` | Mọi hành động đã được áp dụng. |
| `rejected` | `applied` hành động đầu được giữ, hành động kế tiếp sai luật (`errorCode`), phần còn lại chưa chạy. |
| `stale` | Nông trại đã đổi ở máy khác, không hành động nào được áp dụng. |

Cả ba đều là HTTP 2xx kèm nông trại mới nhất. `errorCode` trùng tên khoá chữ của game, ví dụ `common.needCoins`.

## Hành động

Các hành động là `FarmAction` trong [ActionTypes.ts](../../assets/farm/scripts/core/types/ActionTypes.ts). Khác biệt duy nhất: `boost`, `boostMachine`, `boostAnimal` gửi thêm `maxDiamonds`, là giá người chơi đã thấy. Server không bao giờ trừ quá số này. `setPenSpecies` luôn bị từ chối vì loài của chuồng cố định.

## Mã lỗi

| Mã | HTTP | Game làm gì |
| --- | --- | --- |
| `FARM_DISABLED` | 403 | Báo bảo trì, cho thử lại. |
| `FARM_BLOCKED` | 403 | Báo tài khoản bị tạm khoá nông trại, cho thử lại. |
| `FARM_CATALOG_MISMATCH` | 409 | Báo có bản mới, tải lại trang. |
| `FARM_NOT_OPENED` | 409 | Tự mở lại nông trại. |
| `FARM_COMMAND_REUSED` | 409 | Bỏ lệnh, đọc lại nông trại. |
| `FARM_EXCHANGE_CLOSED` | 403 | Báo chưa chuyển được, KEN không bị trừ. |
| `FARM_EXCHANGE_PRICE_CHANGED` | 409 | như trên |
| `FARM_EXCHANGE_INSUFFICIENT_KEN` | 400 | Báo không đủ KEN. |
| `FARM_EXCHANGE_CANCELLED` | 409 | Đơn đã bị chốt là không trả; báo KEN không bị trừ. |
| (không mã) | 401 | Xin token mới từ Ola một lần; vẫn 401 thì báo hết phiên. |
| (không mã) | 429, 5xx | Gửi lại đúng lệnh đó sau 1, 2, 4 rồi 8 giây. |

Giới hạn mỗi tài khoản: 180 lần/phút cho `/open` và `/actions`; 20 lần/phút cho `/restart` và `/exchanges`.

## API admin

Tiền tố `/api/v1/admin/ola-farm`, cần token admin. Mọi lệnh ghi được nhật ký admin chung ghi lại.

| Route | Gửi | Nhận |
| --- | --- | --- |
| `GET /stats` | `from`, `to` (RFC3339, tối đa 366 ngày) | `overview`, `daily` (theo ngày giờ Việt Nam), `levels` |
| `GET /farms` | `q`, `blocked`, `sort` (`lastPlayed`, `level`, `coins`, `diamonds`, `kenSpent`, `created`), `limit`, `offset` | trang `items` gồm người chơi, level, xu, kim cương, KEN đã đổi, trạng thái chặn |
| `GET /farms/:userId` | | tóm tắt, đất, chuồng, máy, kho (kèm tên), `state` gốc |
| `GET /farms/:userId/operations` | `kind`, `limit`, `offset` | biên nhận, kèm admin và lý do nếu có |
| `GET /farms/:userId/exchanges` | `limit`, `offset` | đơn đổi KEN |
| `POST /farms/:userId/adjust` | `coins`, `diamonds` (âm là trừ), `note` | chi tiết mới |
| `POST /farms/:userId/reset` | `keepDiamonds`, `note` | chi tiết mới |
| `POST /farms/:userId/block` | `reason` | chi tiết mới |
| `DELETE /farms/:userId/block` | | chi tiết mới |

Lỗi riêng: `FARM_NOT_FOUND` (404, người này chưa mở nông trại), `FARM_ADMIN_EDIT_EMPTY`, `FARM_ADMIN_EDIT_NEGATIVE`, `FARM_ADMIN_EDIT_RANGE` (400).
