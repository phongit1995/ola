# 11 — Thiết lập bàn: cược KEN và người xem

Ba tùy chọn chủ bàn chọn khi tạo bàn online. Áp dụng cho mọi phiên bản UI; số đo và style của từng màn vẫn theo [02](./02-screen-specs.md) và [style](./style/README.md).

| Tùy chọn | Giá trị | Mặc định | Ai chọn | Đổi được sau khi tạo |
|---|---|---|---|---|
| Cược KEN | số nguyên ≥ 0 | **0** (bàn giao lưu) | chủ bàn, ở S4 | không |
| Cho người khác xem | bật / tắt | **tắt** | chủ bàn, ở S4 | không |
| Người xem được trò chuyện | chọn / bỏ chọn | **chọn** (chỉ hiện khi đã bật Cho người khác xem) | chủ bàn, ở S4 | không |

Chơi với máy (`BotSetupModal`) không có các tùy chọn này: không cược, không ai xem. Modal đó mở với 1 bot, thêm/xóa tối đa 3 bot và chọn mức độ từng bot; không dùng bộ chọn số lượng ([02 §2.3](./02-screen-specs.md#23-modal-chơi-với-máy-botsetupmodal)).

## 1. Cược KEN

### 1.1 Chọn ở S4 Tạo bàn

- Nhóm `Số KEN cược` đặt ngay dưới `Số người`: ô nhập số, bàn phím số (`inputMode="numeric"`), tự thêm dấu chấm hàng nghìn bằng `formatKen`, giá trị ban đầu `0`. Xoá hết thì coi là `0`.
- Dòng phụ dưới ô: `0 = bàn giao lưu, không mất KEN` khi bằng 0; `Bạn có {ken} KEN` khi lớn hơn 0.
- Kiểm tra trước khi gửi, cùng thứ tự và câu chữ với caro (`helpers/room.ts`):

| Điều kiện | Câu lỗi |
|---|---|
| không phải số nguyên, < 0, hoặc > `maxBet` của user (`USER_INFO.maxBet`) | `Số KEN cược không hợp lệ` |
| > số KEN đang có | `Bạn không đủ KEN để tạo bàn` |

- Gửi `ROOM_CREATE {bet, password, maxPlayers, allowSpectators}`. Lỗi từ server: `INVALID_BET`, `INSUFFICIENT_KEN`, `BET_NOT_ALLOWED` (tài khoản khách, tạm khoá cược) hiện dưới ô cược, modal giữ nguyên.

### 1.2 Vào bàn có cược

- Người vào phải có ít nhất `bet` KEN. Thiếu → O5 thông báo, tông cảnh báo, icon `ken`: `Chưa đủ KEN` · `Bàn này cược {bet} KEN. Bạn đang có {ken} KEN.` · nút `Đã hiểu` ([O5 §9](./screens/o5-modal/README.md#9-tình-huống-dùng)).
- Client chặn sớm theo số dư đang biết; server vẫn kiểm lại lúc vào bàn và lúc bắt đầu ván.

### 1.3 Hiển thị

| Màn | Hiển thị |
|---|---|
| S3 Danh sách bàn | cột `KEN`: `{bet}` rồi đồng KEN bên phải, căn phải; bàn 0 ghi `0` + đồng KEN (không ghi `Giao lưu`, đổi 22/10/2026) |
| S5 Phòng chờ | chip dưới tiêu đề panel: `Cược {bet} KEN` hoặc `Giao lưu` |
| S6 Bàn chơi | dòng thông tin đầu menu ☰: `Cược {bet} KEN` hoặc `Giao lưu`; lúc bắt đầu ván, pod mỗi người hiện `−{bet} KEN` 1,2 s như caro |
| S9 Kết quả | mỗi hàng thêm `±KEN`: hạng 1 `+{nhận} KEN` jade, các hạng khác `−{bet} KEN` coral; bàn 0 không hiện |
| S10 Lịch sử | cột `KEN` theo `kenDelta` của mình |

### 1.4 Thanh toán

- Bắt đầu ván: server giữ `bet` của **mỗi** người (escrow). Pot = `bet × số người`.
- Kết thúc: **hạng 1 nhận cả pot trừ phí** `TYCOON_COMMISSION_PERCENT` (mặc định 5%). Các hạng khác mất `bet`. Hạng lấy từ `Rankings` (05 §4.7), nên bỏ cuộc, phá sản, thoát hoặc hết giờ 3 lần đều tính như người thua.
- Ván không bắt đầu được (thiếu người, lỗi escrow) → hoàn `bet` cho mọi người.
- `MATCH_OVER.kenDelta` của mỗi người = số thực nhận trừ `bet`.

## 2. Cho người khác xem

### 2.1 Chọn ở S4 Tạo bàn

- Công tắc `Cho người khác xem`, dòng phụ `Người ngoài bàn xem được ván, không thao tác được`. Mặc định **Tắt**.
- Đặt dưới `Khóa bàn`. Hai tùy chọn độc lập: bàn khóa vẫn có thể cho xem.

### 2.2 Khi tắt (mặc định)

- Ván không có trong `SPECTATE_LIST`.
- `SPECTATE_JOIN` vào ván này trả lỗi `SPECTATE_NOT_ALLOWED`; client báo toast `Bàn này không cho người ngoài xem`.

### 2.3 Khi bật

- Ván xuất hiện trong `SPECTATE_LIST` khi đang chơi; tối đa `MaxSpectators` (20) người xem, đầy thì `SPECTATE_FULL` → toast `Bàn đã đủ người xem`.
- Bàn khóa có bật cho xem thì vào xem không cần mật khẩu; mật khẩu chỉ để vào chơi.

### 2.4 Nút vào xem ở S3

Vào xem từ chính hàng bàn trong danh sách, không có màn danh sách xem riêng. Cột cuối của hàng đổi theo trạng thái bàn:

| Trạng thái bàn | `allowSpectators` | Cột cuối | Bấm |
|---|---|---|---|
| đang chờ, còn chỗ | bất kỳ | `Tham gia` gold | `ROOM_JOIN` (bàn khóa hỏi mật khẩu, S4b) |
| đang chờ, đủ người | bất kỳ | `Tham gia` disabled | — |
| đang chơi | bật | `Xem` paper | `SPECTATE_JOIN {matchId}` (lấy `matchId` của hàng) → S6 chế độ chỉ xem |
| đang chơi | tắt | chip `Đang chơi`, không nút | — |

- Nút `Xem` cùng kích thước nút `Tham gia`; nhãn chữ, không cần icon mới. Đang gửi thì nút hiện spinner, khóa bấm lại.
- Người đang chơi một ván khác bấm `Xem` → server trả `SPECTATE_OWN_MATCH`, client báo toast `Bạn đang trong một ván khác`.
- Ván kết thúc trong lúc gửi → `MATCH_NOT_FOUND`, toast `Ván đã kết thúc` và làm mới danh sách.
- Người xem nhận cùng view như người chơi nhưng `you = -1`; game không có thông tin riêng ngoài bộ thẻ nên không lộ gì thêm (05 §5.1).
- Màn của người xem dùng S6 ở chế độ chỉ xem: không có nút ở cụm lượt, chỉ chip `Lượt của @username`; không mở O3; sheet S7/S8 chỉ xem; menu ☰ chỉ còn `Rời xem` và `Luật chơi`; không thả cảm xúc; trò chuyện theo §2.5.
- S6 hiện số người xem thành một mục trong menu ☰: `{n} người đang xem`, bấm vào mở danh sách người xem (§2.6).
- Hết ván → `SPECTATE_LEFT {reason: match_over}`, người xem về danh sách.

### 2.5 Người xem trò chuyện

- Ô chọn nhỏ `Người xem được trò chuyện` ở S4: một dòng chữ 13 với ô vuông 18 bên trái, không có dòng phụ, không dùng công tắc lớn để hộp Tạo bàn đỡ rườm (user chốt 23/12/2026). Chỉ hiện sau khi bật `Cho người khác xem`, nằm sát ngay dưới hàng đó, mặc định **đã chọn**. Vùng chạm cao 44; ô chọn không lấn sang cột công tắc bên phải nên trên màn 320 chữ xuống hai dòng. Tắt `Cho người khác xem` thì ẩn và gửi `viewerChat = false`.
- **Bật:** người xem có nút Trò chuyện ở footer S6 như người chơi. Sheet Trò chuyện của người xem không có hàng cảm xúc, ô nhập ghi `Nhắn với bàn (bạn đang xem)…`. Tin của người xem có nhãn `xem` sau tên, ở cả màn người chơi lẫn màn người xem khác; chấm màu ghế của dòng đó để navy. Giới hạn tốc độ và độ dài như người chơi.
- **Tắt:** người xem không có nút Trò chuyện và không thấy khung chat. Gửi thẳng `CHAT_SEND` thì server trả `VIEWER_CHAT_OFF`, client báo toast `Bàn này không cho người xem trò chuyện` và ẩn nút. Người chơi vẫn trò chuyện với nhau bình thường.
- Tin của người xem làm hiện chấm tin mới trên nút Trò chuyện của người chơi nhưng không gọi `attention` của app (như Tiến Lên), để người xem không kéo người chơi ra khỏi việc khác. Người xem không bao giờ gọi `attention`.

### 2.6 Chủ bàn xoá tin và mời người xem ra

Chỉ **chủ bàn đang chơi ván đó** làm được; người chơi khác và người xem không có nút, gửi thẳng lệnh thì server trả `NOT_ROOM_OWNER`. Ván ghép qua hàng chờ (không có bàn) thì không ai có quyền này.

- **Hai icon trên tin của người xem.** Trong sheet Trò chuyện (S6), mỗi dòng tin **của người xem** có hai icon nhỏ nằm bên phải, cùng dòng với tin (tin dài xuống dòng thì icon ở dòng đầu): `ic-user-minus` (mời ra) rồi `ic-close` (xoá tin) ở ngoài cùng. Icon 16 trong ô 28×28, màu navy 60%, không viền, không có nút chữ (user chốt 23/12/2026: gọn, chỉ icon). Vùng chạm 36×34, các dòng cách nhau đủ để không chồng. Tên icon khai ở `CHAT_TOOL_ICONS` (`helpers/chat.ts`), muốn đổi hình thì đổi ở đó.
- **Tin của người chơi không có icon nào**, kể cả tin của chính chủ bàn và mọi tin ở phòng chờ S5 (user chốt 23/12/2026: chỉ quản tin của người xem).
- **Xoá tin.** Bấm `ic-close` là xoá ngay, không hỏi lại. Tin biến mất ở màn của mọi người chơi và người xem.
- **Mời ra từ tin nhắn.** Icon `ic-user-minus` chỉ có khi người gửi còn đang xem; người đó đã rời hoặc đã bị mời ra thì dòng tin chỉ còn icon xoá.
- **Mời ra từ danh sách.** Menu ☰ ở S6: dòng `{n} người đang xem` là một mục bấm được (chỉ có khi `n > 0`), mở sheet `Người xem · {n}`: mỗi hàng avatar + `@username`, chủ bàn có nút `Mời ra` ở cuối hàng. Người chơi khác và người xem mở được sheet nhưng chỉ để đọc. Hết người xem thì sheet tự đóng.
- **Xác nhận.** `Mời ra` luôn hỏi lại bằng O5 tông nguy hiểm: `Mời người xem ra` · `@username sẽ không xem tiếp được ván này.` · `Hủy` / `Mời ra`.
- **Người bị mời ra.** Về danh sách bàn với O5 `Đã bị mời ra` · `Chủ bàn đã mời bạn ra khỏi ván này.` · `Đã hiểu` (cả khi biết qua `SPECTATE_LEFT` lẫn khi nối lại mạng rồi bị từ chối `SPECTATE_KICKED`). Bấm `Xem` lại bàn đó trong lúc ván còn chạy → toast `Chủ bàn đã mời bạn ra khỏi ván này`. Lệnh chặn chỉ có hiệu lực trong ván đó; ván sau của cùng bàn thì xem lại được.
- Tin cũ của người bị mời ra không tự mất; chủ bàn xoá riêng nếu muốn.

## 3. Protocol

| Message | Thay đổi |
|---|---|
| `ROOM_CREATE` | `{bet, password, maxPlayers, allowSpectators, viewerChat}`; `allowSpectators` không bắt buộc. Client tycoon luôn gửi (mặc định `false`). Thiếu trường (game khác, client cũ) thì giữ luật cũ: bàn không khóa xem được, bàn khóa không xem được. `viewerChat` cũng không bắt buộc; client tycoon luôn gửi (`true` chỉ khi bật Cho người khác xem và chọn ô Người xem được trò chuyện). Thiếu trường thì người xem được trò chuyện, như Tiến Lên từ trước |
| `ROOM_STATE` | thêm `viewerChat`, chỉ có khi chủ bàn đã chọn |
| `SPECTATE_JOINED` | thêm `viewerChat` (luôn có, đã tính sẵn `true`/`false`); client tycoon chỉ hiện nút Trò chuyện cho người xem khi là `true` |
| `CHAT_SEND` của người xem | bàn tắt thì trả `VIEWER_CHAT_OFF`, không phát tin cho ai; áp dụng cho cả người xem ván lẫn người xem bàn chờ (`ROOM_WATCH`). Người đã bị mời ra thì trả `SPECTATE_KICKED` |
| `CHAT_MESSAGE` | thêm `id` (uuid do server sinh cho mọi tin: trong ván, phòng chờ, của người xem) |
| `CHAT_DELETE` (C2S) | `{matchId, messageId}`, chỉ cho chat trong ván. Chỉ chủ bàn: sai người → `NOT_ROOM_OWNER`; `messageId` rỗng hoặc dài hơn 64 → `INVALID_CHAT_MESSAGE`; ván không còn → `NO_MATCH`. Server không lưu tin nhắn nên không kiểm tin có tồn tại hay là của ai, chỉ phát lại lệnh xoá; client chỉ đưa nút xoá trên tin của người xem |
| `CHAT_DELETED` (S2C) | `{matchId, messageId}` gửi cho mọi người chơi và người xem của ván; client bỏ tin có `id` đó |
| `SPECTATE_KICK` (C2S) | `{matchId, userId}`. Chỉ chủ bàn (`NOT_ROOM_OWNER`); `userId` phải đang xem ván và không phải người chơi (`SPECTATOR_NOT_FOUND`); ván không còn → `MATCH_NOT_FOUND` |
| `SPECTATE_LEFT` | thêm `reason: "kicked"`, gửi cho mọi kết nối của người bị mời ra; sau đó `SPECTATORS` mới cho người chơi và người xem còn lại |
| `SPECTATE_JOIN` | người đã bị mời ra khỏi ván đó → `SPECTATE_KICKED` |
| `ROOM_LIST`, `ROOM_UPSERT`, `ROOM_WAITING`, `ROOM_STATE` | thêm `allowSpectators` (đã có `bet`, `status`, `matchId`), chỉ có khi chủ bàn đã chọn; S3 dùng để hiện nút `Xem` (§2.4); thiếu cờ thì client theo cùng luật server (bàn không khóa xem được) |
| `SPECTATE_LIST` | chỉ trả ván có `allowSpectators = true` (hoặc thiếu cờ và bàn không khóa) |
| `SPECTATE_JOIN` | `SPECTATE_NOT_ALLOWED` khi bàn tắt cho xem (hoặc thiếu cờ và bàn khóa); `ROOM_WATCH` theo cùng luật |

## 4. Việc phía server

Hạ tầng hiện có đã kiểm `bet` (`INVALID_BET`, `INSUFFICIENT_KEN`, `BET_NOT_ALLOWED`, `MaxBet`) và có luồng xem trận. Cần thêm:

1. **Settlement nhiều người (sửa 01/11/2026):**
   - Escrow mọi ghế qua `game_match_players`, hạng từ `Rankings` — có từ khi làm Tiến Lên.
   - `Settlement.WinnerAmounts(gameID, bet, playerCount)`: payout = `bet × số người − phí`, phí = `bet × %` (một phần cược, giữ như Tiến Lên). Engine dùng cùng hàm này cho `MATCH_OVER.payout/kenDelta` (trước đó engine báo theo pot 2 người).
   - Migration `20261101000002_game_ken_delta_per_seat`: ràng buộc `game_matches_ken_delta_check` thành `ken_delta <= bet × max(player_count − 1, 1)` (tính bằng `bigint`). Trước đó `ken_delta <= bet` làm settle bàn 3–4 người có cược lỗi và job thử lại mãi. **Phải chạy migration trước khi deploy server.**
   - `MaxBetFor(số người) = MaxInt32 / số người` để pot không tràn integer: kiểm ở `ROOM_CREATE` (theo `maxPlayers` của bàn), lúc bắt đầu ván và lúc settle; `USER_INFO.maxBet` trả theo số người tối đa của game (Tycoon, Tiến Lên: 536.870.911; game 2 người giữ 1.073.741.823).
2. ~~**Cờ phòng `allowSpectators`.**~~ Đã làm 12/11/2026:
   - `ROOM_CREATE.allowSpectators` là con trỏ `*bool` lưu trong `Room` (Redis, JSON `allowSpectators`, bỏ khi thiếu), nên đi theo `match snapshot.room` và còn sau khi server khởi động lại. Không cần migration SQL.
   - Một hàm `spectatorsAllowed(room)` dùng cho `SPECTATE_LIST`, `SPECTATE_JOIN` (cả ván trong bộ nhớ lẫn snapshot), `ROOM_WATCH` và tin gửi người xem phòng chờ: có cờ thì theo cờ (bật thì bàn khóa vẫn xem được, mật khẩu chỉ để vào chơi); thiếu cờ thì giữ luật cũ — bàn không khóa xem được, bàn khóa trả `SPECTATE_NOT_ALLOWED`. Caro, Tiến Lên, cờ tướng… và client cũ không gửi cờ nên không đổi hành vi.
   - `ROOM_LIST`, `ROOM_UPSERT`, `ROOM_WAITING`, `ROOM_STATE` trả `allowSpectators` khi bàn có cờ. Test: `TestSpectateHonoursRoomSpectatorFlag`, `TestCreateRoomCarriesSpectatorFlag`, `TestRoomWatchRefusesPrivateAndMissingRooms` trong `spectate_test.go`.
3. ~~**Xem trận cho game có `StateViewer`.**~~ Đã làm 11/11/2026: tycoon cài `SpectatorView` (`you = -1`, không lộ bộ thẻ) và nằm trong `playingRoomGames`, nên `ROOM_LIST` có bàn đang chơi kèm `matchId`. 12/11/2026 thêm cờ ở mục 2, chỉ bàn bật cho xem mới hiện nút `Xem`.
4. ~~Config `TYCOON_COMMISSION_PERCENT` (mặc định 5) cạnh các game khác.~~ Đã thêm 01/11/2026.
5. ~~**Cờ phòng `viewerChat`.**~~ Đã làm 23/12/2026: `*bool` lưu trong `Room` cạnh `allowSpectators` (Redis, đi theo `match snapshot.room`, không cần migration SQL). Một hàm `viewerChatAllowed(room)` dùng cho `SpectatorChat`, chat của người xem bàn chờ và `SPECTATE_JOINED`: có cờ thì theo cờ, thiếu cờ thì cho phép. Người chơi của ván không bao giờ bị chặn. Test: `TestSpectatorChatFollowsRoomViewerChatFlag` (cả ván trong bộ nhớ lẫn snapshot), `TestPlayersKeepChattingWhenViewerChatIsOff`, `TestRoomWatcherChatFollowsViewerChatFlag`, `TestCreateRoomCarriesViewerChatFlag` trong `spectator_chat_test.go`.

6. ~~**Xoá tin và mời người xem ra.**~~ Đã làm 23/12/2026, dùng chung cho mọi game (client mới chỉ có ở Cờ Tỷ Phú):
   - `Engine.DeleteChat` (chat trong ván) và `Engine.SpectateKick`; chủ bàn lấy từ `match.room` hoặc `snapshot.room`, nên vẫn đúng sau khi server khởi động lại.
   - Danh sách chặn theo ván nằm ở Redis `GAME:%s:MATCH:%s:VIEWER_BANS` (SET user id, hết hạn cùng ván sau 6 giờ, xoá chung trong `ClearSpectators`). `KickSpectator` (Lua) vừa thêm vào danh sách chặn vừa gỡ mọi ghế xem của người đó (mỗi tab một ghế); `AddSpectator` trả `SpectatorBanned` nếu người đó nằm trong danh sách.
   - `server.go` kiểm danh sách chặn **trước** khi cho socket vào phòng socket của ván, và khi mời ra thì gỡ mọi socket của người đó khỏi phòng bằng `io.In(userRoom).SocketsLeave(matchRoom)` (đi qua Redis adapter nên đúng cả khi chạy nhiều máy), để họ không còn nhận `STATE`/chat. Không đọc được danh sách chặn (Redis lỗi) thì coi như đang bị chặn.
   - Bàn có voice: mời ra cũng gỡ người đó khỏi phòng voice (`revokeVoice`).
   - **Chủ bàn rời ván giữa chừng** (`FORFEIT` kèm rời bàn, ván 3–4 người vẫn chạy tiếp): `match.room` thành rỗng, thiết lập của bàn nằm ở `match.closedRoom`. `allowSpectators` và `viewerChat` đọc từ `room`, thiếu thì đọc `closedRoom` (`tableRoom`), nên bàn tắt xem vẫn không xem được và bàn tắt chat vẫn không chat được. Lúc đó ván không còn chủ bàn: không ai xoá tin hay mời ra được, kể cả chủ bàn cũ.
   - Không cần migration SQL. Test trong `spectator_chat_test.go`: `TestOnlyTheRoomOwnerDeletesMatchChat`, `TestOwnerKicksASpectatorForTheRestOfTheMatch`, `TestQueueMatchHasNoOwnerToModerate`, `TestChatMessagesCarryDistinctIDs`, `TestTableSettingsOutliveAnOwnerWhoLeavesMidMatch`, `TestPrivateTableStaysPrivateAfterTheOwnerLeaves`, `TestKickedSpectatorLosesTheVoiceRoom`; và `TestMatchStoreKickedSpectatorLosesEverySeatAndCannotReturn` (`match_store_test.go`, chạy script Lua trên miniredis).

## 5. Checklist

- [x] S4: ô cược mặc định 0 + kiểm tra; công tắc cho xem mặc định tắt (UI trên dữ liệu giả, [S3 §10](./screens/s3-room-list/README.md#10-bản-dựng-dữ-liệu-giả)).
- [x] S3, S5, S6, S9, S10 hiển thị cược theo §1.3 (12/11/2026): S6 menu ☰ có dòng `Cược {bet} KEN` / `Giao lưu` + `{n} người đang xem` và mục `Luật chơi`; pod hiện `−{bet} KEN` lúc vào ván; S9 mỗi hàng `±KEN` (hạng 1 = `kenDelta` của `MATCH_OVER`, còn lại `−bet`).
- [x] O5 `Chưa đủ KEN` khi vào bàn thiếu tiền (kiểm phía client trên dữ liệu giả).
- [x] Server: settlement 2–4 người, payout `MATCH_OVER` theo số ghế, ràng buộc `ken_delta` + `MaxBet` theo số ghế (migration chưa chạy trên dev/prod), config phí `TYCOON_COMMISSION_PERCENT`.
- [x] Server: `allowSpectators` (thiếu cờ giữ luật cũ cho game khác), xem trận cho `StateViewer`.
- [x] Nút `Xem` ở hàng bàn S3 theo §2.4: chỉ hiện khi bàn đang chơi có `matchId` và `allowSpectators = true`, còn lại chip `Đang chơi`.
- [x] S4: công tắc `Cho người khác xem` hiện lại (mặc định tắt), `createRoom` gửi `allowSpectators`.
- [x] Chế độ chỉ xem ở S6 theo §2.3 (11/11/2026, xem [12 Giai đoạn 6](./12-online-plan.md)).
- [x] S4: ô chọn `Người xem được trò chuyện` (23/12/2026), S6: nút và sheet Trò chuyện cho người xem theo §2.5; test store trong `store/useTycoon.test.ts`.
- [x] S6: chủ bàn xoá tin của người xem, mời người xem ra bằng icon trên dòng tin hoặc từ sheet `Người xem` theo §2.6 (23/12/2026); test store trong `store/useTycoon.test.ts`.
- [x] Test: bàn 0 không trừ KEN; bàn có cược 2/3/4 người, hạng 1 nhận đúng pot trừ phí; bỏ cuộc vẫn mất cược; bàn tắt xem không vào được (`engine/tycoon_settlement_test.go`, `settlement.tycoon_test.go`, `engine/spectate_test.go`).
