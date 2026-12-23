# 03 · Dữ liệu và giao dịch

## Bảng

| Bảng | Giữ gì |
| --- | --- |
| `farms` | Một dòng cho mỗi tài khoản: toàn bộ nông trại (`state` JSONB), `revision`, `epoch`, mã chỉ số, mốc `settled_at_ms` và `blocked_at`/`blocked_reason` khi admin chặn. `updated_at` là lần người chơi lưu gần nhất; thao tác admin không đổi nó. |
| `farm_operations` | Biên nhận của mỗi lệnh: mã lệnh, dấu vân tay nội dung, kết quả, chênh lệch và số dư xu/kim cương/XP. Thao tác admin (`admin_edit`, `admin_reset`) ghi thêm `admin_id` và `note`. |
| `farm_ken_exchanges` | Đơn đổi KEN, trỏ tới đúng một dòng `ken_transactions`. |

- `revision` tăng 1 sau mỗi lần lưu. Game gửi kèm `revision` đang thấy; khác nhau nghĩa là máy khác vừa chơi.
- `epoch` tăng khi chơi lại từ đầu.
- Biên nhận loại `actions` cũ hơn 30 ngày được dọn mỗi 200 lần lưu. Biên nhận tạo nông trại, chơi lại, đổi KEN và thao tác admin giữ mãi.

## Một lệnh được xử lý thế nào

1. Khoá dòng `farms` của người chơi.
2. Lấy giờ của PostgreSQL.
3. Nếu mã lệnh đã có biên nhận: nội dung giống thì trả lại kết quả cũ, khác thì báo `FARM_COMMAND_REUSED`.
4. Cho nông trại sống tới thời điểm hiện tại (cây lớn, máy chạy xong mẻ).
5. So `epoch` và `revision`; lệch thì trả `stale` kèm nông trại mới nhất, không đổi gì.
6. Chạy từng hành động theo luật. Gặp hành động sai thì dừng, giữ những hành động trước đó.
7. Kiểm tra nông trại hợp lệ, lưu nông trại và biên nhận trong cùng giao dịch. Lệnh bị từ chối ngay từ hành động đầu cũng có biên nhận, nên gửi lại vẫn bị từ chối.

Hỏng ở bước nào thì cả giao dịch huỷ. Đọc nông trại (`/open`) không ghi gì, trừ lần đầu tạo mới.

## Thời gian

- Chỉ dùng giờ database, tính bằng mili giây nguyên. Đổi giờ trên điện thoại không có tác dụng.
- Giờ database lùi thì nông trại đứng yên, không chạy ngược.
- Việc đã trả phí tiếp tục khi đóng game. Không cần tiến trình nền: nông trại được tính bù khi có người mở hoặc thao tác.

## Đổi KEN

Thứ tự khoá: `users` → kiểm tra phiên đăng nhập → `farms` → đơn và sổ KEN. Trong một giao dịch: trừ KEN qua `ledger`, cộng kim cương, lưu đơn. Vì vậy không thể trừ KEN mà không có kim cương, hoặc ngược lại.

Mã đơn do game tạo và là khoá chính, nên gửi lại bao nhiêu lần cũng chỉ trừ một lần. Server tính lại số KEN theo tỉ giá của mình và từ chối nếu khác số người chơi đã thấy.

Đơn còn dở từ lần mở trước được **chốt** (`/settle`) chứ không gửi lại: đã trả tiền thì báo xong, chưa thì server ghi một dòng `farm_operations` loại `cancel_order` mang chính mã đơn đó. Yêu cầu đổi KEN cũ có tới muộn cũng bị từ chối, nên KEN không bao giờ bị trừ sau lưng người chơi.

Chơi lại từ đầu giữ nguyên kim cương và các mốc level đã thưởng, nên không thể chơi lại để nhận thưởng level nhiều lần.
