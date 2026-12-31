---
name: uxt-recheck
description: Giai đoạn recheck của /ui-ux-tester — sau khi dev sửa, test lại MỘT lượt trang demo so với Figma (dùng cache), không đọc lại bug / kết quả cũ. Lệch còn thấy → tạo bug mới có ảnh (trùng bug cũ cũng được, coi như chưa fix xong); đã sửa thì tự không xuất hiện.
user-invocable: false
effort: medium
---

> Tên tool ghi theo Claude Code. Nền tảng khác (vd. Antigravity `agy`): tra [platform-tools.md](../uxt-preflight/references/platform-tools.md).

# Recheck — test lại một lượt

Nguyên tắc: **không nạp dữ liệu cũ**. Không đọc `state.bugs`, `findings.json`, `compare-*.json` cũ, subtask, comment hay mô tả bug cũ, không đọc lại Sheet. Chỉ test lại trang hiện tại so với design. Bug đã sửa sẽ tự không xuất hiện; lệch còn thấy thì ghi lại, trùng bug cũ cũng được (coi như chưa fix xong).

Đầu vào duy nhất từ `state.json`: `task` (id, workspace_id, list_id), `inputs` (link Figma, demo), `notes` (PLUGIN_DIR, lựa chọn upload ảnh). Figma: **dùng cache** `RUN/figma/` (`--refresh` chỉ khi user nói design đã đổi).

Thư mục lượt này: `RUN/recheck-<YYYYMMDD-HHmm>/` (gọi là `RC/`), luôn mới, không đọc thư mục recheck cũ.

## 1. Test lại

Làm đúng như `uxt-execute` mục 0, 2, 3a–3c, 4, nhưng ghi mọi file vào `RC/` thay cho `RUN/`:

- Xin phép mở trình duyệt một lần (mục 0).
- Đo mọi section có trong Figma (mục 2; Antigravity: mục 2b với `--out RC`), so typography bằng `compare-texts.mjs` (mục 3a), kiểm bằng mắt (3b), checklist chung (3c).
- Phân loại như mục 3d, nhưng **không hỏi user** trong lượt này: chỉ `class = bug` được tạo bug; `global`, `content`, `note` chỉ ghi vào báo cáo.
- Ảnh khoanh bằng `annotate.mjs` (mục 4), ra `RC/bugs/`.

## 2. Tạo bug — không chống trùng

Theo quy ước `uxt-execute` mục 5 (task type `Bug`, mô tả chỉ có ảnh, gộp theo `group`, **tự upload ảnh**), với hai khác biệt:

- **Bỏ bước chống trùng**: không gọi `clickup_get_task` để lấy subtask, không so với bug cũ.
- Tên thêm hậu tố ngày: `[Bug] <vị trí>: <lỗi, demo vs design> — kiểm lại <dd/mm>`.

Không đổi trạng thái, không comment vào bug cũ; user tự đóng bug cũ không còn xuất hiện.

## 3. Lưu và báo cáo

- Không cập nhật Status test case trong Sheet ở lượt này.
- State: `rechecks += { date, dir, bugs: [{ id, name, images }], notes_count }`. Không ghi đè `state.bugs`.
- Chuyển sang `uxt-report` (tham số: task ID + `recheck`), mục "Kết quả kiểm lại": các bug còn lệch (link), các mục `global` / `content` cần xác nhận, ghi chú lệch nhỏ.
