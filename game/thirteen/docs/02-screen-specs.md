# 02 — Screen specifications

## 1. Hệ tọa độ và safe area

Mọi màn dùng viewport logic 390 × 844.

```css
.tl-screen {
  position: absolute;
  inset: 0;
  min-height: 100%;
  padding-top: max(12px, env(safe-area-inset-top));
  padding-bottom: max(12px, env(safe-area-inset-bottom));
}
```

Grid ngang chuẩn:

- gutter ở 360 px: 16 px;
- gutter ở 390 px: 20 px;
- gutter từ 430 px: 24 px;
- max content width: 472 px;
- khoảng cách dọc thuộc scale 4/8/12/16/20/24/32/40.

Không đặt nội dung quan trọng sát đường cong biên chiếu dưới 12 px.

## 2. Loading

Concept tham chiếu đã duyệt: [concept-loading-style-02-ngay-vui.png](./screenshots/concept-loading-style-02-ngay-vui.png). Concept thể hiện state `connecting` tối giản với nền kem, mảng chiếu aqua, nhận diện “TIẾN LÊN / MIỀN NAM”, dòng “Đang kết nối...” và ba progress dot; không thêm control hoặc dữ liệu ngoài source.

### 2.1 Bố cục

- toàn màn `cream.100`;
- một mảng chiếu aqua hình ellipse chiếm 70% width, nằm giữa y 290–560;
- đường coral/cream/navy chạy theo ellipse;
- title ở tâm y khoảng 360;
- subtitle dưới title 12 px;
- progress indicator dưới subtitle 20 px.

### 2.2 Title

- text thật: “TIẾN LÊN MIỀN NAM”;
- `title.lg`, navy;
- không plaque, không logo raster;
- có thể tách “MIỀN NAM” coral nếu layout cho phép.

### 2.3 Progress

- track 160 × 8, radius pill, `cream.300`;
- fill aqua hoặc sun;
- nếu không có progress thật: ba dot 8 px, chuyển opacity;
- reduced motion: giữ một dot sun tĩnh và text trạng thái.

### 2.4 Error/reconnect

- subtitle đổi sang `coral.500`;
- thêm button secondary “Thử lại” 120 × 44;
- không đổi toàn background thành đỏ.

## 3. Lobby

### 3.1 Cấu trúc dọc tại 390 × 844

| Vùng | Y dự kiến | Chiều cao |
|---|---:|---:|
| topbar | 12–64 | 52 |
| logo | 70–166 | 96 |
| đường cong chuyển nền | 160–194 | 34 |
| CTA stack | 194–394 | 200 |
| room header | 404–448 | 44 |
| room list | 456–832 | flexible |

Ở màn thấp 740–799:

- logo giảm `display.xl` từ 44 xuống 38;
- khoảng logo→CTA giảm 8 px;
- room list vẫn scroll độc lập;
- không giảm vùng chạm button.

### 3.2 Nền

- 0–21%: `cream.100`;
- từ khoảng 19% đến đáy: `mat.bg` + pattern;
- vùng giao dùng curve lớn, không đường ngang thẳng;
- coral outer line 4 px;
- cream gap 7 px;
- navy/teal inner line 2 px;
- không có tường, cây, đồ vật hoặc phong cảnh.

### 3.3 Topbar

- display flex, justify-between, align-center;
- icon back trái 44 × 44;
- balance pill phải, cao 44, rộng theo nội dung 146–174;
- khoảng cách đến safe edge tối thiểu 16 px;
- nền transparent.

Back button:

- `surface.default`, border navy 2 px, radius 12;
- icon 24 px;
- shadow control;
- pressed translateY 2 px.

Balance pill:

- surface cream, border navy 2, radius pill;
- padding 4 px 12 px 4 px 4 px;
- avatar user 34 px: ảnh VIP theo `user.vipType`; fallback `ola_smiley_online.png` khi chưa có VIP;
- khoảng avatar→số 8 px;
- icon Ken vàng chính thức từ `web/src/assets/icons/apps/ken.png`, 20–22 px bên phải, cách số 8 px; không vẽ coin giả bằng CSS/SVG;
- số Ken `body.lg`, tabular nums, navy;
- VIP là nội dung chính bên trong vòng avatar, không chồng thêm badge VIP thứ hai.

### 3.4 Logo

- không frame;
- “TIẾN LÊN”: `display.xl`, navy, center;
- “MIỀN NAM”: 18/22, weight 800, coral, letter-spacing 0.28em;
- có thể đặt bốn suit mini hai bên subtitle: club teal, diamond coral, heart coral, spade teal;
- suit chỉ 12–14 px, opacity 90%, không cạnh tranh title;
- tổng logo width tối đa 320 px.

### 3.5 CTA stack

Container:

- width `calc(100% - 40px)`;
- max-width 440 px;
- margin auto;
- gap 14 px;

Sảnh không còn ghép bàn tự động. Nút lớn là tạo bàn, nút phụ là tập luyện với máy.

“TẠO BÀN”:

- width 100%, min-height 72 px;
- fill `action.primary` gradient cho phép;
- border navy 2 px;
- radius 20 px;
- shadow control;
- label `title.lg`, navy;
- subtitle “Mời bạn bè, tự đặt cược” `body.sm`, navy 86%;
- label và subtitle cách 2–4 px;
- không icon, không glow;
- bấm mở modal tạo bàn (mục 4).

“Tập luyện”:

- min-height 52 px;
- cream fill;
- border navy 2;
- radius 16;
- một hàng giữa: icon máy `ic-bot.svg` 26 px, chữ 17 px weight 800, chip “Chơi với máy” aqua.100 chữ teal.700 11 px;
- shadow control;
- disabled (cream.200) cho tới khi preload xong bộ bài;
- bấm mở modal “Chơi với máy” (mục 4.4).

Hàng “Lịch sử” / “Xếp hạng” (`tl-lobby-links`) ngay dưới Tập luyện:

- 2 nút chia đôi, gap 10 px, cao 44 px (không giảm ở màn thấp để giữ vùng chạm 44 px);
- cream.100, viền navy 2, radius 14, shadow control;
- icon 22 px (`ic-history.svg`, `ic-trophy.svg`) + chữ 15 px weight 800 (14 px dưới 360 px);
- bấm mở màn Lịch sử chơi (mục 3.8) hoặc Bảng xếp hạng (mục 3.9).

### 3.6 Room list header

- layout: title trái, refresh button phải;
- title `title.md`, navy;
- số trong ngoặc `teal.600`;
- refresh 40 × 40, radius 12, cream fill, navy border;
- icon 22 px;
- khoảng header→row đầu 10 px.

### 3.7 Room list

- scroll dọc;
- padding-bottom tính safe area + 16 px;
- gap 10–12 px;
- scrollbar 4 px teal alpha 25%;
- không có frame bao ngoài danh sách.

Room row tại 390:

- width 100%;
- min-height 78 px;
- cream fill;
- border navy 2 px;
- radius 16;
- shadow control;
- padding 10 px 12 px;
- grid: `48px minmax(0,1fr) auto`;
- column gap 10 px.

Nội dung:

- avatar 48 px;
- room name 15–16 px, weight 800, ellipsis một dòng;
- lock icon 14 px ngay sau tên;
- meta row cách tên 4 px;
- seat dots 9 px, gap 4 px;
- filled `aqua.500`, empty `aqua.100` với outline teal 15%;
- occupancy `body.sm`, `teal.600`, tabular nums;
- cược nằm cùng meta row trong pill vàng nhạt: icon Ken 15 px + số Ken đã format dấu chấm, không lặp chữ “Ken” trong row;
- cược `0` vẫn phải hiện rõ là `0`, vì đây là bàn chơi không cược chứ không phải thiếu dữ liệu;
- action 84–96 × 42 px.

State:

- joinable: action vàng, label “Vào bàn”;
- playing: row vẫn cream, badge coral nhỏ “Đang chơi”, action aqua nhạt, label navy;
- full: action `cream.200`, border `teal.700`, label “Đầy”;
- không đủ Ken: action coral nhạt, border coral, label “Thiếu Ken” và disable join;
- locked: lock icon sun/coral nhưng tên vẫn navy;
- muted không dùng opacity cho toàn row vì sẽ làm text khó đọc;
- hover pointer: fill `#FFF7DF`;
- focus-within: ring blue 3 px cách 2 px.

Empty state:

- nằm giữa vùng list;
- icon bốn lá bài outline navy/aqua, 56 px;
- text “Chưa có bàn nào — hãy tạo bàn đầu tiên!” `body.md`;
- không dùng ảnh minh họa AI.

### 3.8 Màn Lịch sử chơi

Phủ toàn màn trên sảnh (`tl-records`, role dialog, Esc hoặc nút back để đóng). Dữ liệu lấy từ server, chỉ ván online; ván tập không lưu. Chi tiết luật dữ liệu ở `10-history-leaderboard.md`.

- **Nền:** aqua.400 + pattern như sảnh.
- **Header:** dải cream.100, viền dưới coral 4 px + bóng navy 3 px; nút back 44 px trái, tiêu đề “Lịch sử chơi” 22 px giữa.
- **Danh sách** (max-width 504, padding 16, gap 10), mỗi ván một thẻ cream.50 viền navy 2, radius 16:
  - lưới `30px | 1fr | auto | 10px`: huy chương hạng (vàng / bạc / đồng / bét coral, giống màn kết quả) · “Về Nhất/Nhì/Ba/Bét” 16 px + dòng phụ “Bàn N người” 12 px kèm chồng tối đa 3 avatar 24 px của người cùng bàn (thêm “+N”) · bên phải Ken `+29.500` teal / `−5.000` coral (hoặc chip “Không cược”, “Hoàn cược” khi hòa) trên, giờ “14:05 · Hôm nay / Hôm qua / dd/MM” 11 px dưới · mũi tên mở rộng.
  - Ván về Nhất có dải vàng nhạt bên trái; ván về Bét chữ tiêu đề coral.
  - Bấm thẻ mở bảng hạng đủ của ván (nền aqua nhạt, viền trên nét đứt): huy chương 26 px, avatar 30 px, tên (mình hiện “Bạn” màu teal), nhãn hạng. Một thẻ mở tại một thời điểm, có `aria-expanded`.
  - Dưới 360 px: ẩn chữ “Bàn ”, avatar 22 px.
- Cuối danh sách: “Hiện tối đa 100 ván gần nhất.”
- **Trạng thái:** đang tải (3 chấm + “Đang tải...”), lỗi (icon cảnh báo, tiêu đề, nút gold “Thử lại” 44 px), trống (“Chưa có ván online nào. Ván tập với máy không lưu ở đây.”).

### 3.9 Màn Bảng xếp hạng

Cùng khung với 3.8, tiêu đề “Bảng xếp hạng”.

- **Tab kỳ:** khung cream.50 viền navy 2, radius 15, 3 tab cao 44 px “Hôm nay / Tuần này / Tháng này”; tab chọn nền navy.800 chữ cream. Là tablist, phím ← → Home End đổi kỳ.
- **Dòng chú thích** 12 px dưới tab: trái “Tính từ 0h hôm nay / Tính từ thứ Hai 26/10 / Tính từ 01/10”, phải “Xếp theo số ván về Nhất”.
- **Mỗi hàng** lưới `30px | 40px | 1fr | auto`: hạng (top 3 huy chương vàng/bạc/đồng, còn lại đĩa cream) · avatar 40 · tên (cắt “…”) + chip “Lv N” navy, dòng phụ “N ván” và “+Ken” teal khi có Ken thắng · bên phải số lần Nhất 22 px + chữ “NHẤT”.
- **Hàng của mình:** nền aqua.100, viền teal.700, tên hiện “Bạn”.
- Dưới 360 px: lưới `26px | 34px | 1fr | auto`, số Nhất 20 px.
- Cuối danh sách: “Bằng số ván Nhất thì ai ít ván thua hơn đứng trên. Hiện top 100.”
- **Trạng thái:** như 3.8, trống ghi “Chưa ai về Nhất trong kỳ này. Vào bàn và giành hạng đầu tiên!”.

## 4. Modal tạo bàn và nhập mật khẩu

Concept tham chiếu đã duyệt cho state tạo bàn: [concept-create-room-style-02-ngay-vui.png](./screenshots/concept-create-room-style-02-ngay-vui.png). Concept giữ nguyên lobby phía sau backdrop, dùng modal kem, mặc định chọn “4 người”, cược mặc định `0 Ken`, placeholder “Không đặt mật khẩu” và hai hành động “Hủy”/“Tạo bàn”. Modal nhập mật khẩu tái sử dụng cùng shell, input và action family nhưng lấy title/nội dung runtime từ source.

Từ 23/12/2026, dưới ô mật khẩu có ô chọn nhỏ một dòng “Người xem được trò chuyện” (mặc định chọn, khoá khi có mật khẩu). Chi tiết ở [08 § 5](./08-room-table-result-implementation.md).

### 4.1 Backdrop

- `rgba(8,46,74,.38)`;
- backdrop blur tối đa 3 px, có fallback không blur;
- click ngoài đóng nếu logic cho phép;
- focus trap bắt buộc.

### 4.2 Modal

- width `min(350px, calc(100% - 32px))`;
- cream fill;
- navy border 2 px;
- radius 20 px;
- shadow overlay;
- padding 20 px;
- không title plaque;
- top accent là line coral 48 × 4 px, radius pill, căn giữa, optional.

Title:

- `title.lg`, navy;
- center hoặc left nhất quán; mặc định center;
- margin-bottom 18 px.

Field label:

- 13/18, weight 800, navy;
- margin-bottom 6 px;

Số người chơi: hộp tạo bàn không còn chọn 2/3/4 (bỏ từ 18/11/2026). Bàn luôn tạo với 4 ghế (`ROOM_CREATE` gửi `maxPlayers: 4`), chủ bàn đóng/mở ghế ngay trong bàn chờ (§ 5.3).

Input cược Ken:

- label “Cược mỗi người”;
- mặc định `0`, đồng nghĩa chơi không cược;
- height 48 px, grid `26px minmax(0,1fr) auto`;
- icon đầu ô dùng đúng `web/src/assets/icons/apps/ken.png`, visible 26 × 26 px;
- số tiền là input numeric keyboard, live text 17 px weight 800, tabular nums và format dấu chấm theo `vi-VN`;
- suffix “KEN” 13 px weight 800, navy;
- helper mặc định “0 Ken = chơi không cược.”; khi lớn hơn 0 ghi rõ số Ken mỗi người cần có;
- nếu cược vượt số dư hoặc `maxBet`: border/helper coral, `aria-invalid=true`, disable nút “Tạo bàn”;
- server/store nhận đúng số cược đã parse, không hard-code về 0.

Input mật khẩu:

- height 46 px;
- cream.50 fill;
- navy border 2 px;
- radius 12 px;
- horizontal padding 12 px;
- font 15/20 weight 700;
- placeholder navy 52%;
- focus ring blue 3 px ngoài border;
- error border coral + error text 12 px dưới input.

Actions:

- hai nút cùng height 48;
- gap 10 px;
- cancel cream;
- confirm vàng;
- ở width dưới 350 vẫn giữ một hàng nếu label vừa, nếu không stack dọc confirm trước.

### 4.3 Loading submit

- giữ width nút;
- spinner navy 16 px;
- label vẫn còn hoặc dùng “Đang tạo...”;
- disable input để tránh submit kép;
- không giảm opacity modal.

### 4.4 Modal “Chơi với máy”

Cùng khung `tl-lobby-modal` với modal tạo bàn (cream, viền navy 2, radius 20), nhưng thay vạch accent coral bằng huy hiệu.

- **Đầu hộp:** huy hiệu tròn 56 px (gradient aqua → teal, viền navy, icon `ic-bot.svg` 32 px, nảy vào khi mở), tiêu đề “Chơi với máy”, dòng phụ “Chọn đối thủ và độ khó cho ván tập” 13 px navy 62%.
- **Hàng tiêu đề danh sách:** “Đối thủ N/3” trái (số màu teal); nút viên thuốc “+ Thêm máy” cao 28 px phải, mờ khi đủ 3 máy.
- Mặc định 3 máy mức Thường (bàn 4 người); tối thiểu 1 máy, tối đa 3.
- **Mỗi máy một hàng** `34px | 1fr | 28px`, nền cream.100, radius 14, có vạch màu 4 px bên trái theo mức:

  | Mức | Màu | Mô tả dưới tên |
  |---|---|---|
  | Dễ | aqua.400 / teal.700 | “Đánh bừa” |
  | Thường | sun.400 / nâu vàng | “Giữ bài” |
  | Khó | coral.400 / coral.500 | “Nhớ bài” |

  - Viền avatar 34 px cùng màu mức.
  - Tên “Máy 1/2/3” 13 px weight 800, mô tả mức 11 px bên dưới.
  - Bên phải cùng hàng là bộ chọn mức dạng viên thuốc (cao 26 px, chữ 11 px). Ô đang chọn tô màu nhạt của mức và viền màu mức. Là radiogroup, phím mũi tên đổi mức.
  - Màn hẹp dưới 360 px: bộ chọn xuống dòng dưới tên, ẩn mô tả mức.
  - Nút xoá tròn 28 px viền coral, xám khi còn 1 máy.
- **Chip luật** canh giữa: “Bàn N người: bạn + M máy” (aqua) · “30 giây/lượt” · “Không cược” · “Không cộng EXP”.
- **Actions:** Hủy (ghost) / Bắt đầu (gold, focus mặc định).
- Vừa khung 320 × 568 khi có 3 máy, không phải cuộn.

## 5. Phòng chờ

Concept tham chiếu đã duyệt: [concept-room-style-02-ngay-vui.png](./screenshots/concept-room-style-02-ngay-vui.png). Concept thể hiện góc nhìn chủ bàn, 3/4 người, hai khách đã sẵn sàng, một ghế trống, chat phòng và cặp hành động “Rời bàn”/“Bắt đầu”. Source React vẫn là chuẩn cho tên, dữ liệu và trạng thái runtime.

### 5.1 Background

- toàn màn `mat.bg` + pattern;
- topbar đặt trên dải cream cao 72–82 px;
- mép dưới topbar có coral 4 px + cream 6 px + navy 2 px;
- không có kiến trúc hoặc frame ngoài.

### 5.2 Topbar/title

- back 44 × 44 bên trái;
- title center trong phần còn lại;
- title tối đa hai dòng: “Bàn của {owner}” và occupancy/password meta;
- dòng chính 17 px weight 800 navy;
- meta 12 px teal;
- spacer phải bằng width back để title căn giữa quang học.

### 5.3 Seat grid

- 2 cột;
- gap 12 px;
- padding 16–20 px;
- row min-height 126 px;
- luôn vẽ đủ 4 ô (`roomSeatSlots` trong `helpers/room.ts`): người ngồi lấp từ ô đầu, tiếp theo là ghế trống, các ô vượt `maxPlayers` là ghế đóng;
- ghế không gắn vị trí, nên đóng ghế chỉ là giảm `maxPlayers` đi 1 và mở là tăng 1.

Occupied seat:

- cream surface;
- navy border 2;
- radius 18;
- shadow control;
- padding 12 px;
- avatar 58 px ở tâm trên;
- name 15 px, max một dòng, ellipsis;
- badge dưới name 4 px;
- owner có crown sun ở góc trái trên và border-top accent sun 4 px;
- kick button 32 × 32 góc phải trên, cream/coral state, chỉ host thấy.

Empty seat:

- aqua.100 35% hoặc transparent;
- navy border 2 px dashed, dash 7 gap 5;
- plus circle 42 px, cream fill, navy outline;
- text “Ghế trống” 13 px navy 70%;
- không illustration ghế;
- chủ bàn thấy nút ổ khoá 32 × 32 góc phải trên ở ghế trống **cuối cùng** (cùng chỗ nút mời ra), bấm là đóng ghế đó. Không hiện khi bàn còn 2 ghế hoặc không còn ghế trống.

Closed seat (`.tl-seat-closed`):

- nền navy 28%, viền navy 45% dashed, không shadow;
- vòng tròn 42 px có icon `ic-lock.svg`, chữ “Ghế đóng” cream 82%;
- với chủ bàn, ghế đóng **đầu tiên** là nút, có dòng phụ “Chạm để mở”; các ghế đóng khác và mọi ghế đóng ở góc nhìn khách/người xem chỉ để xem;
- gửi `ROOM_SEATS { roomId, maxPlayers }`. Server chỉ nhận từ chủ bàn khi bàn đang chờ, `maxPlayers` trong 2–4 và không ít hơn số người đang ngồi; sai thì trả `ROOM_SEATS_INVALID`. Đổi xong server phát `ROOM_STATE` cho cả bàn và người xem, `ROOM_UPSERT` cho sảnh. Người vào ghế đã đóng nhận `ROOM_FULL`.
- bàn đủ người thì muốn đóng ghế phải mời bớt người ra trước. Số ghế giữ qua các ván.

### 5.4 Chat phòng

- cream panel;
- navy border 2;
- radius 16;
- margin 12–20 px;
- min-height 136 px, max-height 190 px;
- log scroll, padding 10 px 12 px;
- input row divider navy alpha 16%;
- input flex 1;
- send button 44 × 44 hoặc label 64 × 44.

Chat line:

- username weight 800, navy;
- dấu hai chấm cùng màu;
- message weight 600;
- line-height 18 px;
- không cần bubble cho log phòng;
- link/mention dùng teal.700 và underline.

### 5.5 Actions đáy

- sticky trong safe bottom;
- gradient fade aqua→transparent ở phía trên 20 px chỉ khi nội dung scroll;
- hai nút, gap 10 px;
- “Rời bàn” cream;
- host: “Bắt đầu” vàng;
- player: “Sẵn sàng” vàng, khi ready đổi cream + check teal;
- disabled dùng cream.200 + dashed/soft border và label rõ.

## 6. Bàn chơi

### 6.1 Cấu trúc

| Vùng | Y tại 390×844 | Ghi chú |
|---|---:|---|
| topbar kem | 0–68 | back/title/chat |
| curve trên | 62–88 | coral/cream/navy |
| opponent top | 82–176 | avatar/name/count |
| opponent left/right | 205–348 | bám cạnh |
| trick center | 300–520 | vùng bài đã đánh |
| local identity | 556–620 | avatar/name/status |
| hand | 610–758 | fan bài |
| action bar | 764–832 | safe bottom |
| curve dưới | 824–844 | trang trí, sau action |

Các giá trị co giãn theo chiều cao bằng `clamp()`; trick center không được chồng hand.

### 6.2 Nền bàn

- vùng chính aqua + pattern;
- topbar và strip đáy cream;
- curve trên/dưới đồng bộ lobby;
- không vành gỗ, không bàn oval 3D, không huy hiệu trung tâm;
- pattern giảm opacity còn 2–3% tại trick center để bài rõ.

### 6.3 Topbar

- back và chat 44 × 44;
- title “Tiến Lên Miền Nam” 17–20 px navy;
- title truncate nếu viewport nhỏ nhưng không xuống hai dòng;
- background cream;
- z-index trên card animation.

### 6.4 Opponent pod

Pod không có panel bao toàn bộ. Nó là stack:

1. avatar 48–54 px;
2. nameplate cream;
3. card stack + count hoặc badge.

Top opponent:

- centered;
- avatar 50 px;
- nameplate min 80, max 132, height 28;
- card mini đặt bên trái count;
- toàn pod width không quá 150.

Left/right opponent:

- inset cạnh 12–16 px;
- avatar 50 px;
- nameplate max 100 px;
- mini stack và count hướng vào tâm bàn;
- không che trick center.

Nameplate:

- cream fill;
- navy border 1.5–2 px;
- radius pill;
- padding 2 px 10 px;
- text 13–14 px weight 800;
- ellipsis.

Mini card stack:

- dùng `back.webp` hiện có hoặc card-back SVG được duyệt;
- 3 lá lệch x 5 px và rotate -6/0/6° tối đa;
- width mỗi lá 20–24 px;
- count 14 px navy, tabular nums.

### 6.5 Turn state

- ring conic sun quanh avatar, dày 4 px;
- track cream 60%;
- active thêm outer navy 1 px để giữ hình;
- urgent ≤5 giây chuyển phần còn lại sang coral và pulse opacity;
- không glow;
- inactive không render progress ring, chỉ avatar outline chuẩn.

### 6.6 Trick center

- vùng logic khoảng 150 × 158 tại 390;
- không có panel fill;
- chỉ dùng dashed cream border 2 px khi bàn trống hoặc cần gợi vùng đánh;
- border radius 18 px;
- khi có bài, dashed border giảm opacity 20% hoặc ẩn;
- card giữ tỷ lệ asset hiện tại;
- tối đa 4 lá hiển thị có overlap nhưng rank vẫn đọc được;
- owner chip cream, navy border, pill, nằm dưới trick 10 px;
- hint khi chưa có bài dùng cùng chip nhưng text teal/navy.

Chop FX:

- 6–10 tia coral/sun dạng SVG nét phẳng;
- scale 0.85→1, opacity 0→1→0 trong 500 ms;
- không particle kim loại hoặc glow.

### 6.7 Local player

- avatar 54–60 px ở trái, bám trên hand;
- active ring sun rõ hơn opponent;
- nameplate “Bạn” cream, gắn cạnh avatar;
- badge/place/pass nằm dưới hoặc phải nameplate, không chồng hand;
- disconnect state có coral pill, không phủ tối toàn bàn.

### 6.8 Hand

- giữ logic fan hiện tại;
- card width theo `clamp(48px, 14.1vw, 68px)` tùy số lá và viewport;
- overlap đủ để rank/suit góc trái hiện rõ;
- baseline cong nhẹ, tổng rotate không quá ±6°;
- shadow card: `0 3px 6px rgba(8,46,74,.20)`;
- selected: translateY -14 px, outline sun 3 px hoặc shadow sun ngắn;
- multi-select giữ cùng độ nâng;
- dealing state không khóa khả năng đọc action quá lâu.

### 6.9 Action bar

- hai nút chính “Bỏ lượt” và “Đánh”;
- gap 12 px;
- margin 20 px;
- height 52–56 px;
- “Bỏ lượt”: cream fill;
- “Đánh”: sun fill;
- width bằng nhau;
- action bar nền transparent;
- nếu có “Bỏ chọn”, dùng button compact 40–44 px trước hai nút hoặc text link phía trên, không làm ba nút chật.

Disabled:

- cream.200 fill;
- navy border alpha 48%;
- text navy alpha 58%;
- shadow bỏ;
- cursor và `aria-disabled` đúng;
- không chỉ giảm opacity toàn element dưới 50%.

## 7. Chat overlay trên bàn

Concept tham chiếu đã duyệt: [concept-table-chat-style-02-ngay-vui.png](./screenshots/concept-table-chat-style-02-ngay-vui.png). Concept giữ nguyên bàn chơi dưới backdrop, dùng bottom sheet kem với sáu reaction tile, chat log không bubble, input “Nhập tin nhắn...” và CTA “Gửi”; nội dung tin nhắn thực tế vẫn là dữ liệu runtime.

- backdrop navy 30%;
- bottom sheet cream;
- width 100%, max-width theo app;
- radius 24 px 24 px 0 0;
- border navy 2 px, bỏ border-bottom;
- max-height 62vh;
- padding bottom safe area;
- drag handle 40 × 4 teal alpha 35%, chỉ trang trí.

Reaction row:

- horizontal scroll;
- mỗi button 44 × 44;
- cream.100 fill, navy 1.5 px border, radius 12;
- reaction asset hiện có max 28 px;
- selected/press aqua.100.

Chat log và input dùng quy cách phòng chờ. Nút gửi vàng 48 px. Nút đóng là icon 44 px ở header sheet hoặc click backdrop.

## 8. Disconnect, toast và banner

Disconnect:

- pill coral.500, text cream.50;
- navy border 2 px;
- icon wifi-off 16 px;
- nằm trên local info, không che bài;
- countdown dùng tabular nums.

Toast:

- top-center dưới safe area;
- max-width 342 px;
- cream fill;
- navy border 2;
- left accent 5 px theo semantic color;
- radius 14;
- shadow panel;
- text 13–14 px navy;
- không black toast.

Finish banner:

- cream hoặc sun fill theo ý nghĩa;
- navy border 2;
- radius pill/16;
- live text;
- width theo nội dung, max 300 px;
- animation scale 0.96→1, không particle bắt buộc.

## 9. Result screen

Concept tham chiếu đã duyệt: [concept-result-style-02-ngay-vui.png](./screenshots/concept-result-style-02-ngay-vui.png). Concept thể hiện kết quả thường của bốn người trên backdrop bàn chơi đã giảm contrast, gồm đủ biến thể hạng nhất, người hiện tại, hàng trung tính, hạng cuối và cặp hành động “Rời bàn”/“Chơi tiếp”. Các trường hợp tới trắng, disconnect và forfeit tiếp tục theo state spec bên dưới/source React.

### 9.1 Backdrop/card

- backdrop navy radial 38–66% + blur 3 px, fade-in;
- result card cream, width `min(354px, 100%)`, lề màn 16 px (12 px khi rộng < 380);
- border navy 2, radius 26, bóng đáy 6 px + overlay, pop-in;
- padding trên 46 px để chừa huy hiệu, hai bên 16 px;
- max-height `calc(100dvh - safe areas - 72px)`;
- dải màu nhạt 120 px đầu thẻ theo tông: vàng (Nhất), aqua (giữa), coral (Bét);
- nội dung ranking scroll nếu cần.

### 9.2 Huy hiệu và tiêu đề

- huy hiệu tròn 76 px đè mép trên thẻ, viền navy 2.5;
- Nhất: vương miện trên nền vàng, tia sáng xoay chậm phía sau, pháo giấy rơi khắp màn;
- Nhì/Ba: số hạng trên nền bạc/đồng; Bét: số hạng trên nền coral;
- người xem hoặc không rõ hạng: vương miện, tiêu đề "Kết quả ván";
- dòng nhỏ "KẾT QUẢ VÁN" teal, giãn chữ;
- tiêu đề "Bạn về Nhất!" / "Bạn về Nhì" / "Bạn về Bét" 30 px (Bét màu coral);
- câu phụ: động viên theo hạng, hoặc lý do kết thúc (mất kết nối / có người rời bàn);
- tới trắng: sun pill thay câu phụ.

### 9.3 Ranking row

- min-height 56 px, radius 16, nền cream.100, viền navy 16%;
- grid `30px 40px minmax(0,1fr) auto`, gap 10 (rộng < 380: `26px 36px`, gap 8);
- huy chương số hạng 30 px: vàng, bạc, đồng; hạng Bét viền coral;
- tên ellipsis + nhãn hạng nhỏ (Nhất/Nhì/Ba/Bét) bên dưới;
- pill "+N EXP" bên phải khi server gửi `expGains`;
- hàng Nhất nền vàng viền navy; hàng của mình nền aqua viền teal;
- các hàng trượt lên lần lượt cách nhau 80 ms.

Variants:

- first: sun.300 tint 35%, left accent sun 5 px;
- me: aqua.100 tint 55%, outline navy 2 px;
- last: coral.300 tint 16%, badge coral;
- nếu vừa first vừa me, dùng fill sun và thêm dot teal “Bạn”, không chồng hai background.

### 9.4 Actions

- “Về sảnh” cream;
- “Chơi tiếp” sun;
- height 48;
- gap 10;
- sticky dưới card nếu rows scroll.

## 10. Responsive

### 10.1 Width 360–389

- gutter 16;
- logo 38–42 px;
- room row action 80 px;
- opponent name max 88 px;
- hand giảm card width/overlap tự động;
- không giảm touch target dưới 44.

### 10.2 Width 430–520

- content max 472 và center;
- topbar vẫn theo app width;
- room row có thể tăng padding 14;
- card hand không vượt 72 px;
- không kéo radius/border theo tỷ lệ.

### 10.3 Landscape

Game ưu tiên portrait. Nếu landscape được phép:

- table chuyển dùng safe area ngang;
- lobby/modal center với max-width;
- nếu chiều cao dưới 520, room list/table phải scroll hoặc dùng layout landscape riêng;
- không đơn giản scale toàn canvas xuống gây chữ/touch quá nhỏ.

## 11. Z-index

| Layer | z-index |
|---|---:|
| page/mat | 0 |
| normal content | 10 |
| hand/trick animation | 20 |
| sticky actions/topbar | 30 |
| toast | 50 |
| chat backdrop/panel | 60/61 |
| modal backdrop/card | 70/71 |
| result | 80/81 |

Không tạo z-index tùy ý ngoài scale nếu không cập nhật bảng này.

## 12. Screen QA bắt buộc

Mỗi release chụp các state:

- loading, reconnect error;
- lobby 0/1/4+ phòng;
- lobby nút Tạo bàn + Tập luyện + hàng Lịch sử / Xếp hạng;
- lịch sử: có ván 2/3/4 người (thắng, thua, có/không cược), mở rộng một ván, trống, lỗi;
- bảng xếp hạng: 3 kỳ, có hàng của mình, trống, lỗi;
- modal Chơi với máy 1/2/3 máy;
- ván tập 2 và 4 người, kết quả ván tập;
- create room default/error/loading;
- password room default/error;
- room 4 ghế với 0/1/2 ghế đóng, host (đóng/mở) và guest (chỉ xem);
- ready/not-ready/start-disabled;
- table đầu lượt, đang chọn, có thể đánh, không thể đánh;
- pass, chop, finish, disconnect;
- chat empty/full/keyboard open;
- result normal/instant/disconnect/forfeit;
- 360×800, 390×844, 520×932;
- reduced motion và keyboard focus.
