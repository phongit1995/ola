# 05 · Client

## Hai chế độ

| | Có tài khoản Ola | Không có tài khoản |
| --- | --- | --- |
| Lớp dùng | `OnlineSession` | `GameSession` |
| Nông trại lưu ở | Server | `localStorage` |
| Xuất/nhập file | Không có | Có |
| Đổi KEN | Khi admin bật | Không |

Mở từ Ola mà chưa nhận được tài khoản thì màn tải hỏi người chơi, như trước. Đã có tài khoản nhưng không tới được server thì màn tải báo mất kết nối và cho thử lại; game **không** tự chuyển sang bản lưu trên máy.

## Một thao tác đi thế nào

1. `OnlineSession.dispatch` chạy luật TypeScript và hiện kết quả ngay.
2. `FarmSync` xếp hành động vào hàng chờ và ghi xuống máy. Mỗi lúc chỉ có một yêu cầu; các lần chạm cách nhau dưới 500 ms đi chung.
3. Server trả nông trại đúng. Game phát lại những hành động còn chờ lên trên rồi hiển thị.
4. Nếu chỉ khác mốc thời gian (bình thường), game chép mốc đó vào nông trại đang hiện, nên cửa sổ đang mở không bị vẽ lại.

Đồng hồ (`ServerClock`) bám giờ server và không bao giờ chạy trước server, nên thứ đã chín trên màn hình thì cũng đã chín trên server.

## Khi có sự cố

| Tình huống | Kết quả |
| --- | --- |
| Mất phản hồi | Gửi lại cùng mã lệnh, chỉ tính một lần. |
| Hai lần liên tiếp không tới được server | Hiện "Mất kết nối" và khoá thao tác; tự nối lại. |
| Máy khác vừa chơi | Mở bản mới nhất, bỏ những thao tác chưa gửi và báo cho người chơi. |
| Server từ chối một hành động | Trả lại hành động đó, báo lý do. Những thao tác sau vẫn được gửi, trừ thao tác gọi mẻ máy hay con vật theo số (số có thể đã lệch) và tăng tốc (có thể trả kim cương cho thứ khác). |
| Thoát game | Gửi ngay phần còn chờ. Phần chưa có trả lời được gửi lại ở lần mở sau, trừ khi nông trại đã đổi ở máy khác. |
| Thoát khi đang đổi KEN | Lần mở sau **chốt** đơn: đã trả thì báo nhận kim cương, chưa thì huỷ hẳn. Không gửi lại. |
| Đơn đổi KEN bị từ chối | Chốt đơn rồi mới báo, để yêu cầu cũ tới muộn không trừ KEN. |
| Game vừa có bản mới | Bỏ thao tác chưa gửi vì giá có thể đã khác; đơn đổi KEN vẫn được chốt. |
| Đang chờ chơi lại từ đầu mà máy khác vừa chơi | Huỷ việc chơi lại. Nếu yêu cầu đã gửi mà chưa có trả lời thì giữ tới khi biết kết quả. |
| Quay lại sau khi ẩn | Đọc lại nông trại. |

Trên máy chỉ còn: việc chưa được xác nhận (`ola-farm.online.pending`, mỗi lần mở một khoá riêng nên các cửa sổ không ghi đè nhau) và cài đặt âm thanh (`ola-farm.online.settings`), tách theo tài khoản.

## Bản lưu cũ trên máy

Giữ nguyên, không nhập vào tài khoản. Tài khoản bắt đầu nông trại mới trên server.

## Chạy thử ở máy

1. Migrate database dev rồi chạy API ở cổng 8080.
2. `pnpm -C game dev` chuyển `/api/v1/ola-farm` sang API (đổi địa chỉ bằng `API_SERVER`).
3. Mở `/ola-farm/index.html?token=<access token>` hoặc mở từ web Ola.
