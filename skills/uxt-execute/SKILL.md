---
name: uxt-execute
description: Giai đoạn 3 của /ui-ux-tester — so trang demo với Figma theo test case (từng section, typography, kích thước, trạng thái, responsive), ghép và khoanh ảnh lỗi, tạo subtask Bug trên ClickUp có ảnh trong mô tả, cập nhật Status test case. Figma lấy một lần vào cache (REST gọi gộp → MCP → trình duyệt khi user đồng ý).
user-invocable: false
effort: medium
---
> Tên tool ghi theo Claude Code. Nền tảng khác (vd. Antigravity `agy`): tra [platform-tools.md](../uxt-preflight/references/platform-tools.md).


# Execute UI/UX test

Đầu vào: `state.json`, tab `Testcases` (đọc bằng `get_values`, chỉ cột ID / Test Item / Test scenario / Expected / Status), link Figma + demo trong state. Thư mục làm việc: `.ui-ux-tester/<TASK_ID>/` (gọi là `RUN/`).

## 0. Xin phép một lần

Trước khi mở bất kỳ trang nào, hỏi user **một câu duy nhất** "Chạy execute?", liệt kê: các link demo sẽ mở, việc sẽ làm (đổi viewport, chụp màn hình, đọc style bằng JS), và sẽ tạo subtask Bug trên ClickUp + cập nhật Status test case. Đồng ý → áp dụng cho cả giai đoạn này. Gặp trang đăng nhập / storefront password / password store → **dừng, nhờ user tự nhập**, không nhập hộ.

Trình duyệt: Claude Code → Claude in Chrome (đọc skill `anthropic-skills:chrome-browser` trước lần dùng đầu; không có → built-in browser chỉ cho trang localhost). Antigravity → `scripts/demo-measure.mjs` (mở Chrome riêng, chạy ẩn); trình duyệt sẵn có chỉ để xem bằng mắt, **không** dùng để lấy số đo. Mọi ảnh chụp phải lưu ra file trong `RUN/shots/`.

## 1. Figma — cache → REST → MCP → trình duyệt

Mục tiêu: mỗi task lấy Figma **một lần**, mọi lần chạy sau đọc cache. Thư mục cache: `RUN/figma/`.

1. **Cache / REST** — chạy (một lệnh cho mọi frame: desktop + tablet/mobile nếu có link):

   ```bash
   node "<PLUGIN_DIR>/scripts/figma-fetch.mjs" --file <fileKey> --node <nodeId> [--node <nodeId>...] --out RUN/figma
   ```

   - Cache cũ chưa có `gaps.json` / `icons.json`: script tự sinh lại từ `raw.json`, không gọi API.
   - Exit 0 → dùng kết quả (`cached: true` = không tốn lệnh gọi nào). Mỗi frame có `frame.json` (section + rect + ảnh), `texts.json` (typography, line-height đã theo em, căn lề, số dòng), `gaps.json` (khoảng cách giữa các phần tử kề nhau), `icons.json` (icon + text neo), `img/<section>.png`, `img/_frame.png`. **Không đọc `raw.json`** trừ khi thiếu dữ liệu.
   - User yêu cầu làm mới (design vừa sửa) → thêm `--refresh`.
   - Exit 3 (không có `FIGMA_TOKEN`) → bước 2. Exit 4 (rate limit REST) / 5 (không có quyền) → bước 2, ghi lý do vào `state.notes`.
2. **Figma MCP** (chỉ khi bước 1 không dùng được) — gọi ít nhất có thể rồi **tự ghi vào cùng cấu trúc cache** ở trên để lần sau không gọi lại:
   - `create_session` một lần; `get_metadata` frame → section + rect; `get_screenshot` cả frame (`maxDimension` = max(FW, cao), tối đa 4096, curl URL về `img/_frame.png`, không base64).
   - `get_design_context` chỉ cho section đang có test case liên quan, không gọi cả frame.
   - MCP báo hết quota / rate limit → dừng gọi MCP, sang bước 3.
3. **Trình duyệt** — **hỏi user** trước, rồi đọc Figma (panel Typography/Fill) cho phần còn thiếu. Gợi ý user đặt `FIGMA_TOKEN` để lần sau không phải làm vậy.

Độ rộng frame `FW` = `frame.json.width` (thường 1440). Toạ độ trong `texts.json` / `sections[].rect` tính từ góc frame.

## 2. Demo — cùng chiều rộng

Trên **Antigravity** → làm theo mục 2b, bỏ qua ba bước dưới đây.

1. Mở demo, đặt viewport rộng đúng `FW`: `resize_window`, rồi kiểm `innerWidth` bằng JS; lệch → chỉnh tiếp. Không so khi khác kích thước.
2. Với từng section (theo thứ tự trên → dưới):
   - Tìm selector section trên demo (`find` / `read_page` giới hạn, không đọc cả trang).
   - Gửi [references/collect-styles.js](references/collect-styles.js) vào `javascript_tool` với `ROOT` = selector đó, `LIMIT` = 200 → ghi ngay kết quả ra `RUN/styles-<section>.json` (thêm khoá `"section": "<slug Figma tương ứng>"`), không đọc lại hay in lại vào hội thoại. Có context-mode → chạy qua context-mode. Việc này chạy ngay trong phiên (không giao subagent) để giữ đúng tab Chrome đang mở và chọn đúng phần tử.
   - `scroll_to` section, ghi `scrollY`, `computer screenshot` với `save_to_disk: true` → `RUN/shots/demo-<section>.png`. Ảnh là viewport: toạ độ dùng khi khoanh = toạ độ trang − `scrollY` lúc chụp.
3. Xong → trả viewport về mặc định (`resize_window` preset desktop / kích thước ban đầu).

### 2b. Demo trên Antigravity

1. Liệt kê section của trang:

   ```bash
   node "<PLUGIN_DIR>/scripts/demo-measure.mjs" outline --url "<demo>" --width <FW> --out RUN
   ```

2. Đọc `RUN/outline-<FW>.json`, ghép từng section Figma (`frame.json`) với một selector theo tiêu đề và thứ tự trên trang. Ghi `RUN/sections-<FW>.json`: `[{ "slug": "<slug Figma>", "selector": "<selector>" }]`. Không ghép được → không đoán, đưa vào "Chưa kiểm tra" kèm lý do.
3. Đo tất cả trong một lệnh:

   ```bash
   node "<PLUGIN_DIR>/scripts/demo-measure.mjs" collect --url "<demo>" --width <FW> --sections RUN/sections-<FW>.json --out RUN
   ```

   → `RUN/styles-<FW>-<slug>.json` (dùng cho `--demo` ở 3a) và `RUN/shots/demo-<FW>.png` (cả trang). Kết quả có `truncated: true` → section quá 200 text, chia nhỏ selector rồi đo lại.
4. Trạng thái cần thao tác (hover, tab, accordion): `demo-measure.mjs shot --url … --width <FW> [--click <selector>] [--hover <selector>] --out RUN/shots/<tên>.png`. Ảnh là viewport: toạ độ khoanh = toạ độ trang − `scrollY` in ra.

Toạ độ khi khoanh ảnh demo (mục 4): ảnh cả trang dùng thẳng toạ độ trang với `refWidth` = `FW`. Trang cao hơn 16.000px không có ảnh cả trang: dùng `shot.image` trong file styles, `refWidth` = `shot.refWidth`, toạ độ = toạ độ trang − `shot.origin`.

| Mã thoát | Nghĩa | Làm gì |
|---|---|---|
| 3 | Không có Chrome | Dừng, nhờ user cài Chrome hoặc đặt `CHROME_PATH` |
| 4 | Trang cần đăng nhập / mật khẩu | Báo user, chạy `demo-measure.mjs login --url "<demo>"` ở **chế độ nền** (chờ tới 10 phút). User tự nhập trong cửa sổ Chrome vừa mở, cửa sổ tự đóng khi xong → chạy lại lệnh trước. **Không nhập hộ** |
| 5 | Không thấy selector | Section khác vẫn được đo. Sửa selector của các mục trong `failed`, chạy lại riêng các mục đó |
| 6 | Trang lỗi HTTP / không tải được | Dừng, báo user kèm thông báo lỗi. Trang chặn trình duyệt tự động hoặc có CAPTCHA → không tìm cách vượt |

## 3. So sánh

### 3a. Typography, spacing, icon + chính tả — bằng script, cho **mọi** text

```bash
node "<PLUGIN_DIR>/scripts/compare-texts.mjs" --figma RUN/figma/<frame>/texts.json \
     --demo RUN/styles-<s1>.json --demo RUN/styles-<s2>.json ... \
     [--wireframe] --out RUN/compare-<frame>.json
```

`--wireframe` khi tên task chứa "Wireframe" (bỏ font-family). Đọc **phần `summary` trước**, rồi từng nhóm; không in cả file. Script đã:

- Ghép text Figma ↔ demo theo nội dung (giống ≥ 0.8 nhưng khác chữ → `spelling`: nghi sai chính tả / sai nội dung).
- So font-size (> 1px), font-weight, line-height **theo em, 3 số lẻ** (> 0.05em), màu hex + opacity, font-family, letter-spacing (> 0.5px), hoa/thường thực tế.
- **Căn lề chữ** (`text-align`): left / center / right / justify, chỉ so khi khung chữ rộng hơn dòng chữ (Figma không phải auto-width).
- **Spacing giữa các phần tử** (`gaps.json`, tự lấy cùng thư mục `texts.json`): mỗi cặp phần tử kề nhau trong design (đoạn chữ → heading, heading → grid, card → card, tiêu đề → giá trong card…) được đo lại trên demo theo nhánh DOM chứa chúng; lệch > 2px → nhóm lỗi `spacing dọc` / `spacing ngang`, tên dạng `<phần tử Figma> → <phần tử Figma>`. Cặp có phần tử không chứa text (ảnh, icon) → `notes` "spacing chưa đo tự động", kiểm bằng mắt ở 3b. Ảnh lỗi spacing: khoanh cả hai phần tử (`figma_rect` / `demo_rect` là cặp khung) và ghi khoảng cách hai bên.
- **Số dòng**: số dòng hiển thị khác design (vd. tiêu đề 2 dòng thành 3 dòng). Text đã lệch cỡ chữ / letter-spacing thì chỉ ghi chú.
- **Chữ bị cắt / tràn**: demo có ellipsis, line-clamp hoặc nội dung tràn khung mà design không cắt chữ.
- **Icon** (`icons.json`): mỗi icon Figma được tìm lại trên demo quanh text cùng khung; không thấy → `icon thiếu`, lệch kích thước > 2px → `icon kích thước`, khác màu → `icon màu`. Đúng hình icon hay không vẫn xem bằng mắt trên ảnh chụp (3b).
- **Gộp** cùng một lệch qua nhiều section thành một `group` (vd. `line-height 1.286em → 1.4em` ở hero, about, blog).
- Đánh dấu `global: true` khi màu / font-family / letter-spacing lệch giống nhau ở ≥ 3 section — dấu hiệu token toàn trang.
- `notes`: lệch nhỏ, line-height Auto, spacing ≤ 2px → chỉ ghi chú, **không** tạo bug.
- `missing`: text có trong Figma, không thấy trên demo → kiểm bằng mắt (thiếu phần tử, hay đổi nội dung).

Mỗi `group` (không global) là ứng viên **một** bug. Typography Fail trong test case mà `groups` rỗng → kiểm lại input (thiếu section nào, `LIMIT` đủ chưa) trước khi kết luận Pass.

### 3b. Bằng mắt + DOM — theo từng section

- Thiếu / thừa phần tử; text lặp; thứ tự sai; ảnh sai / lặp trong cùng section.
- Kích thước ảnh, độ rộng container (`maxWidth`, rect), chiều cao section, khoảng cách của các cặp trong `notes` "spacing chưa đo tự động" (có ảnh / icon).
- Icon: đúng hình so với design (so ảnh chụp với `img/<section>.png`).
- Trạng thái mặc định (tab/accordion mở sẵn, slide đầu, nút active).
- Responsive tablet/mobile: chỉ so khi Figma có frame tương ứng (lặp bước 2 + 3a với độ rộng frame đó). Không có frame → chỉ ghi lỗi vỡ layout rõ ràng (tràn ngang, chữ đè nhau), còn lại ghi "chưa kiểm tra — không có design".

### 3c. Checklist chung của team (luôn chạy, nhanh)

Theo [references/team-checklist.md](references/team-checklist.md): chính tả, hover button/link/menu, badge đồng bộ, giá sale khác biệt và thống nhất toàn trang, không lặp text/ảnh/sản phẩm trong một section, link không `#`/không 404, ảnh nét.

### 3d. Phân loại trước khi tạo bug

Mỗi phát hiện ghi vào `RUN/findings.json` với `class`:

| class | Khi nào | Xử lý |
|---|---|---|
| `bug` | Lệch style/layout của theme so với Figma, vượt ngưỡng | Tạo bug (bước 5) |
| `global` | `group.global = true` (token toàn trang: màu chữ, font, letter-spacing) | **Hỏi user một lần** cho tất cả nhóm global: "chủ định hay lỗi?" Lỗi → một bug chung |
| `content` | Khác do dữ liệu store / nội dung nhập (tên menu, tên sản phẩm, ngày, ảnh sản phẩm, số item), hoặc design có thể chủ ý khác | Gom thành danh sách "Cần xác nhận", hỏi user **một lần**; chỉ tạo bug cho mục user xác nhận là lỗi |
| `note` | Lệch nhỏ, Auto, alpha/overlay chưa chắc | Chỉ ghi chú báo cáo |

Bài học từ lần chạy tay: các bug bị Reject đều thuộc loại `content` (menu "Preset", text case trên mobile, bố cục ảnh do nội dung) — không tạo bug cho loại này khi chưa hỏi.

Mỗi phát hiện: `{ id, class, section, kind, element, design, demo, rects: {design, demo}, case_ids, group }`.

## 4. Ảnh lỗi

Mỗi điểm lệch (hoặc nhóm điểm cùng vùng) → một file spec rồi chạy:

```bash
node "<PLUGIN_DIR>/scripts/annotate.mjs" RUN/specs/<n>.json
```

`<PLUGIN_DIR>`: lấy từ `state.notes` (preflight đã tìm, theo platform-tools.md).

Spec: xem đầu file [scripts/annotate.mjs](../../scripts/annotate.mjs). Quy ước:

- Ảnh design: `RUN/figma/<frame>/img/_frame.png` với `refWidth` = `FW`, toạ độ theo frame. Không có `_frame.png` (frame quá lớn) → dùng `img/<section>.png` với `refWidth` = độ rộng section, toạ độ = rect − góc section (`sections[].rect`).
- `design.scale` / `demo.scale` = `"auto"` với `refWidth` như trên (Figma) và `innerWidth` (demo) — script tự xử lý retina / ảnh thu nhỏ.
- `crop` quanh vùng lỗi + ~80px lề, cùng vùng ở cả hai bên.
- `boxes[].label`: nhãn ngắn (vd. `14px / 1.8em`).
- `lines`: `design` / `demo` có giá trị cụ thể (vd. `14px / 1.5em / #1A1A1A` vs `14px / 1.8em / #6B6B6B`), `conclusion` một câu kết luận lỗi.
- `out`: `RUN/bugs/<n>-<section>-<lỗi>.png`. Mở xem lại một ảnh đầu tiên để chắc nhãn đọc được.

## 5. Subtask Bug

Quy ước (bắt buộc, giống bug team tạo tay):

- **Task type `Bug`**. Trước khi tạo bug đầu tiên, kiểm list có type `Bug` (tạo thử bug đầu với `task_type = "Bug"`; lỗi do không có type → **dừng, hỏi user**, không tự tạo bug không có type).
- **Tên**: `[Bug] <vị trí>: <lỗi, demo vs design>` — giá trị cụ thể, line-height theo em. Bug gộp nhiều section ghi vị trí dạng nhóm, vd. `[Bug] Text mô tả 14px (About, Hero, Blog, FAQ): line-height 1.4em, design 1.286em`.
- **Mô tả CHỈ có ảnh đã khoanh, nhúng trong mô tả, không một chữ nào** — kể cả khi upload lỗi (lúc đó hỏi user, không thay bằng chữ). Thông tin chi tiết nằm trong ảnh (3 dòng DESIGN / DEMO / kết luận).

Các bước:

1. **Gộp**: mỗi `group` của compare-texts = một bug; các lỗi bằng mắt cùng loại (cùng sai gap, cùng thiếu variant ở nhiều card) → một bug, nhiều ảnh.
2. **Chống trùng**: so với `state.bugs` và subtask hiện tại (`clickup_get_task` include subtasks). Trùng vị trí + lỗi → không tạo; trạng thái **Reject → không sửa, không tạo lại**, ghi vào báo cáo.
3. **Tạo**: `clickup_create_task` với `workspace_id = state.task.workspace_id`, `list_id = state.task.list_id`, `parent = state.task.id`, `task_type = "Bug"`, không mô tả.
4. **Ảnh vào mô tả** (chỉ ảnh trong `RUN/bugs/`):
   - **Tự upload, không nhờ user gắn ảnh tay.** `clickup_request_attachment_upload` với `task_id` = subtask → upload file theo hướng dẫn trả về (thường là `curl` qua Bash) → lấy URL attachment.
   - Upload bị chặn (sandbox / mạng của Bash, lỗi quyền) → chạy lại đúng lệnh upload đó để ứng dụng hỏi quyền, user bấm cho phép. Chỉ khi đã thử và vẫn lỗi mới sang bước hỏi user bên dưới, kèm thông báo lỗi thật.
   - `clickup_update_task` `markdown_description` = các dòng `![](<url>)`.
   - **Bug đầu tiên của mỗi run**: `clickup_get_task` include description để xác nhận mô tả là `![](...)`. Không đúng → dừng, hỏi user: (a) chấp nhận ảnh ở Attachments, mô tả để trống, hay (b) upload qua giao diện web ClickUp (cần đồng ý mở trình duyệt). Ghi lựa chọn vào `state.notes`.
5. Ghi `state.bugs += { id, name, images, case_ids, finding_ids }`.

## 6. Cập nhật test case (không được ghi đè header)

1. `get_values` vùng header (dòng 1–5) của tab `Testcases`. Tìm **cột** có header đúng chữ `Status` (không phân biệt hoa thường) và cột `ID`. Không thấy `Status` → không ghi, báo user.
2. `get_values` cột ID từ dòng dữ liệu đầu tiên (dòng đầu sau header có ID dạng `TC-…`) để biết **số dòng** của từng case.
3. Ghi **từng ô** `<cột Status><dòng>` của case đã chạy: `Pass` / `Fail` (giá trị có trong dropdown). Không ghi range liền nhiều dòng, không bao giờ ghi vào dòng ≤ dòng header.
4. Đọc lại header sau khi ghi; header bị đổi → khôi phục đúng giá trị cũ ngay, ghi chú báo cáo.

## 7. Đối chiếu trước khi kết thúc

- **Mỗi case Fail phải có bug** (`state.bugs[].case_ids`) **hoặc** lý do trong báo cáo (đang chờ xác nhận `content`/`global`, trùng bug cũ, bug Reject). Còn case Fail "mồ côi" → quay lại bước 3–5 cho case đó.
- Mỗi bug phải gắn ít nhất một case (hoặc ghi `[Checklist]` nếu đến từ checklist chung).
- `phases_done += "execute"`, lưu state, chuyển sang `uxt-report`.
