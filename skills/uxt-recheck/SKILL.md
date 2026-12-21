---
name: uxt-recheck
description: Giai đoạn recheck của /ui-ux-tester — sau khi dev sửa, đo lại các bug đang chờ test (trạng thái như "testing"), so lại với Figma bằng cache + compare-texts, báo bug nào đã đạt / còn lỗi / phát sinh lỗi mới. Chỉ đổi trạng thái hoặc comment trên ClickUp khi user đồng ý.
user-invocable: false
effort: medium
---

> Tên tool ghi theo Claude Code. Nền tảng khác (vd. Antigravity `agy`): tra [platform-tools.md](../uxt-preflight/references/platform-tools.md).

# Recheck

Đầu vào: `state.json` (đã có `execute`), cache Figma `RUN/figma/`, subtask hiện tại của task. Mọi lệnh ClickUp truyền `state.task.workspace_id`.

## 1. Chọn bug cần kiểm lại

1. `clickup_get_task` include subtasks → danh sách subtask `[Bug] …` (và subtask chỉnh sửa khác nếu user yêu cầu).
2. Trạng thái "dev đã sửa, chờ test": mặc định `testing`. Lần đầu chạy recheck cho list này → hỏi user tên trạng thái đúng (vd. `testing`, `ready for qa`) và ghi vào `state.notes`.
3. Bỏ qua bug `reject`, `live` / `closed` (đã xong) trừ khi user chỉ định.
4. Ghép mỗi bug với `state.bugs[]` (ảnh, finding, case). Bug không có trong state (do người tạo tay) → đọc tên bug để biết vị trí + giá trị design cần đạt.

## 2. Đo lại — chỉ section liên quan

- Figma: **dùng cache**, không gọi lại (trừ khi user nói design đã đổi → `figma-fetch.mjs --refresh`).
- Demo: mở cùng chiều rộng frame (hỏi trước khi mở trình duyệt, như execute), chạy lại `collect-styles.js` **chỉ cho các section có bug cần kiểm**, ghi `RUN/recheck/styles-<section>.json`. Giao việc thu style cho subagent `uxt-style-collector` giống execute (mục 2), để JSON không vào hội thoại chính.
- Typography: chạy lại `compare-texts.mjs` với các file mới → `RUN/recheck/compare.json`. Nhóm lệch của bug không còn → đạt.
- Lỗi bằng mắt (thiếu phần tử, kích thước, trạng thái mặc định, nội dung): đo lại rect / kiểm DOM / chụp vùng đó.

## 3. Kết luận từng bug

| Kết quả | Điều kiện |
|---|---|
| **Đạt** | Mọi điểm lệch trong bug đã về trong ngưỡng (≤1px, ≤0.05em, đúng màu / nội dung) |
| **Còn lỗi** | Còn ít nhất một điểm vượt ngưỡng → ghi giá trị hiện tại vs design |
| **Lỗi mới** | Sửa làm phát sinh lệch khác ở cùng section (vd. sửa line-height làm text tràn) |

Còn lỗi / lỗi mới → tạo ảnh khoanh mới bằng `annotate.mjs` (`RUN/recheck/bugs/`), như execute.

## 4. Ghi kết quả (cần user đồng ý)

1. In bảng kết quả trước (bug → Đạt / Còn lỗi / Lỗi mới, giá trị hiện tại).
2. Hỏi user **một lần** có cập nhật lên ClickUp không và theo cách nào:
   - Đạt → đổi trạng thái sang trạng thái user chỉ định (vd. `live`), hoặc chỉ comment.
   - Còn lỗi → comment ảnh khoanh mới + giá trị hiện tại, giữ/đổi trạng thái theo user.
   - Lỗi mới → tạo bug mới theo quy ước của execute (task type `Bug`, mô tả chỉ có ảnh).
3. User không đồng ý → không ghi gì lên ClickUp; chỉ báo cáo.
4. Cập nhật Status test case liên quan trong Sheet theo đúng quy tắc mục 6 của execute (tìm cột theo header, ghi từng ô, không đụng header).
5. State: `rechecks += { date, results: [{ bug_id, result, values }] }`.

## 5. Báo cáo

Dùng `uxt-report` với thêm mục "Kết quả kiểm lại".
