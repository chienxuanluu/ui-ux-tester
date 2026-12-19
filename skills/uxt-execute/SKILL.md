---
name: uxt-execute
description: Giai đoạn 3 của /ui-ux-tester — so trang demo với Figma theo test case (từng section, typography, kích thước, trạng thái, responsive), ghép và khoanh ảnh lỗi, tạo subtask Bug trên ClickUp có ảnh trong mô tả, cập nhật Status test case. Figma lấy một lần vào cache (REST gọi gộp → MCP → trình duyệt khi user đồng ý).
user-invocable: false
---
> Tên tool ghi theo Claude Code. Nền tảng khác (vd. Antigravity `agy`): tra [platform-tools.md](../uxt-preflight/references/platform-tools.md).


# Execute UI/UX test

Đầu vào: `state.json`, tab `Testcases` (đọc bằng `get_values`, chỉ cột ID / Test Item / Test scenario / Expected / Status), link Figma + demo trong state. Thư mục làm việc: `.ui-ux-tester/<TASK_ID>/` (gọi là `RUN/`).

## 0. Xin phép một lần

Trước khi mở bất kỳ trang nào, hỏi user một câu, liệt kê: các link demo sẽ mở, việc sẽ làm (đổi viewport, chụp màn hình, đọc style bằng JS). Đồng ý → áp dụng cho cả giai đoạn này. Gặp trang đăng nhập / storefront password / password store → **dừng, nhờ user tự nhập**, không nhập hộ.

Trình duyệt: Claude Code → Claude in Chrome (đọc skill `anthropic-skills:chrome-browser` trước lần dùng đầu; không có → built-in browser chỉ cho trang localhost). agy → trình duyệt sẵn có của agy. Mọi ảnh chụp phải lưu ra file trong `RUN/shots/`.

## 1. Figma — cache → REST → MCP → trình duyệt

Mục tiêu: mỗi task lấy Figma **một lần**, mọi lần chạy sau đọc cache. Thư mục cache: `RUN/figma/`.

1. **Cache / REST** — chạy (một lệnh cho mọi frame: desktop + tablet/mobile nếu có link):

   ```bash
   node "<PLUGIN_DIR>/scripts/figma-fetch.mjs" --file <fileKey> --node <nodeId> [--node <nodeId>...] --out RUN/figma
   ```

   - Exit 0 → dùng kết quả (`cached: true` = không tốn lệnh gọi nào). Mỗi frame có `frame.json` (section + rect + ảnh), `texts.json` (typography, line-height đã theo em), `img/<section>.png`, `img/_frame.png`. **Không đọc `raw.json`** trừ khi thiếu dữ liệu.
   - User yêu cầu làm mới (design vừa sửa) → thêm `--refresh`.
   - Exit 3 (không có `FIGMA_TOKEN`) → bước 2. Exit 4 (rate limit REST) / 5 (không có quyền) → bước 2, ghi lý do vào `state.notes`.
2. **Figma MCP** (chỉ khi bước 1 không dùng được) — gọi ít nhất có thể rồi **tự ghi vào cùng cấu trúc cache** ở trên để lần sau không gọi lại:
   - `create_session` một lần; `get_metadata` frame → section + rect; `get_screenshot` cả frame (`maxDimension` = max(FW, cao), tối đa 4096, curl URL về `img/_frame.png`, không base64).
   - `get_design_context` chỉ cho section đang có test case liên quan, không gọi cả frame.
   - MCP báo hết quota / rate limit → dừng gọi MCP, sang bước 3.
3. **Trình duyệt** — **hỏi user** trước, rồi đọc Figma (panel Typography/Fill) cho phần còn thiếu. Gợi ý user đặt `FIGMA_TOKEN` để lần sau không phải làm vậy.

Độ rộng frame `FW` = `frame.json.width` (thường 1440). Toạ độ trong `texts.json` / `sections[].rect` tính từ góc frame.

## 2. Demo — cùng chiều rộng

1. Mở demo, đặt viewport rộng đúng `FW`: `resize_window`, rồi kiểm `innerWidth` bằng JS; lệch → chỉnh tiếp. Không so khi khác kích thước.
2. Với từng section (theo thứ tự trên → dưới):
   - Tìm selector section trên demo (`find` / `read_page` giới hạn, không đọc cả trang).
   - Gửi [references/collect-styles.js](references/collect-styles.js) vào `javascript_tool` với `ROOT` = selector đó → JSON gọn. Output > ~8KB hoặc có context-mode → chạy qua context-mode / ghi ra `RUN/styles-<section>.json`, chỉ đọc phần cần.
   - `scroll_to` section, ghi `scrollY`, `computer screenshot` với `save_to_disk: true` → `RUN/shots/demo-<section>.png`. Ảnh là viewport: toạ độ dùng khi khoanh = toạ độ trang − `scrollY` lúc chụp.
3. Xong → trả viewport về mặc định (`resize_window` preset desktop / kích thước ban đầu).

## 3. So sánh

Theo từng section, đối chiếu test case liên quan và tìm:

- Thiếu / thừa phần tử; text sai chính tả, text lặp; thứ tự sai.
- Kích thước ảnh, độ rộng container (`maxWidth`, rect), khoảng cách lớn.
- Trạng thái mặc định (tab/accordion mở sẵn, slide đầu, nút active).
- Typography từng text: font-size, font-weight, line-height, color, font-family (**bỏ font-family nếu tên task chứa "Wireframe"**).
- **Line-height luôn theo em**: `px / font-size` (25.2px với 14px = 1.8em; 150% = 1.5em). Ghi cả hai theo em, có thể kèm px.
- Responsive tablet/mobile: chỉ so khi Figma có frame tương ứng (lặp bước 2 với độ rộng frame đó). Không có frame → chỉ ghi lỗi vỡ layout rõ ràng (tràn ngang, chữ đè nhau), còn lại ghi "chưa kiểm tra — không có design".

**Ngưỡng**: lệch ≤ 1px hoặc ≤ 0.05em, hoặc line-height Figma = "Auto" → chỉ ghi chú trong báo cáo, **không** tạo bug. Màu: so hex; khác do alpha/overlay → ghi chú, xác minh bằng zoom trước khi tạo bug.

Kết quả mỗi điểm lệch ghi vào `RUN/findings.json`: `{ section, kind, element, design, demo, rects: {design, demo}, case_ids }`.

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

1. **Gộp**: lỗi cùng loại (vd. cùng sai line-height ở nhiều text, cùng sai màu nút) → một subtask, nhiều ảnh.
2. **Chống trùng**: so với `state.bugs` và danh sách subtask hiện tại (`clickup_get_task` subtasks). Đã có bug cùng vị trí + cùng lỗi → không tạo mới; trạng thái **Reject → không sửa**, ghi vào báo cáo.
3. **Tên**: `[Bug] <vị trí>: <lỗi, demo vs design>` — line-height theo em, vd. `[Bug] Hero title: line-height 1.8em, design 1.5em`.
4. **Tạo**: `clickup_create_task` với `list_id = state.task.list_id`, `parent = state.task.id`, `task_type = "Bug"`. Lỗi vì không có type Bug → tạo lại không có `task_type`, ghi chú báo cáo. Không đặt mô tả chữ.
5. **Ảnh vào mô tả** (chỉ ảnh đã khoanh trong `RUN/bugs/`):
   - `clickup_request_attachment_upload` với `task_id` = subtask → làm theo hướng dẫn trả về (upload bằng `curl`) → lấy URL attachment.
   - `clickup_update_task` `markdown_description` = các dòng `![](<url>)`, không chữ.
   - **Lần đầu trong mỗi run**: `clickup_get_task` subtask đó để xác nhận ảnh hiện trong mô tả. Không hiện → dừng tạo tiếp, hỏi user: (a) chấp nhận ảnh nằm ở Attachments, hay (b) upload qua giao diện web ClickUp (cần đồng ý mở trình duyệt). Ghi lựa chọn vào `state.notes` để lần sau không hỏi lại.
6. Ghi `state.bugs += { id, name, images, case_ids }`.

## 6. Cập nhật test case

Case đã chạy: `Status` = `Pass` / `Fail` (giá trị có trong dropdown của tab). Case không chạy được → giữ `Not Run`, ghi lý do vào báo cáo. Ghi một lần bằng `update_values` theo từng ô Status (không ghi đè cột khác).

## 7. Kết thúc

`phases_done += "execute"`, lưu state, chuyển sang `uxt-report`.
