---
name: uxt-testing-scope
description: Giai đoạn 1 của /ui-ux-tester — sinh hoặc cập nhật Testing Scope (6 mục) cho một ClickUp task, ghi vào tab "Testing Scope" của Google Sheet của task, share link và gắn vào task. Hỏi lại các điểm "Cần xác nhận" đến khi chốt.
user-invocable: false
effort: medium
---
> Tên tool ghi theo Claude Code. Nền tảng khác (vd. Antigravity `agy`): tra [platform-tools.md](../uxt-preflight/references/platform-tools.md).


# Testing Scope

Đọc trước: `state.json` (từ `uxt-preflight`). Nội dung chuyên môn theo **[references/prompt.md](references/prompt.md)** (cách đọc, xác định phạm vi, quy tắc viết, 6 mục, quy ước ưu tiên, tự kiểm tra) và mẫu **[references/template.md](references/template.md)**.

Skill này **ghi đè** phần lưu trữ của prompt gốc: không dùng Google Doc — dùng Google Sheet như dưới. Phần "Thông tin đầu vào" lấy từ state, không hỏi lại.

## 1. Thu thập căn cứ (gọn)

- Task: mô tả, acceptance criteria, ảnh đính kèm, comment làm rõ (đã có tóm tắt trong `state.notes`; chỉ đọc lại comment khi cần chi tiết).
- Figma: danh sách section từ cache `RUN/figma/<frame>/frame.json` (preflight đã lấy). Chưa có cache → `get_metadata` frame chính một lần. Không gọi `get_design_context` ở giai đoạn này.
- Code: chỉ khi thư mục hiện tại là source của project được test. Có `graphify-out/` → hỏi graph trước, rồi mới đọc file. Xác định đúng branch/PR của task.
- Tester phụ trách: assignee QA của task, hoặc user hiện tại (`clickup_get_user`). Ngày lập theo giờ Việt Nam.
- Checklist chung của team theo `task.page_type` ([team-checklist.md](../uxt-execute/references/team-checklist.md)): đưa các mục áp dụng (hover, link, chính tả, badge, giá sale, lặp nội dung, responsive theo frame Figma có sẵn) vào mục 2 / mục 4 của scope. Rủi ro hạ tầng (CDN, mạng chậm, FOUT) → mục 6 "Ngoài phạm vi" trừ khi task yêu cầu.

## 2. Google Sheet của task

1. `state.inputs.spreadsheet` đã có → dùng file đó (đọc tab `Testing Scope` bằng `get_values` trước khi ghi; giữ nội dung user đã sửa, mâu thuẫn → đánh dấu "Cần xác nhận", không ghi đè).
2. Chưa có → Google Drive `create_file` với `title = "UI/UX Test — <TASK_ID> — <Tên task>"`, `contentMimeType = application/vnd.google-apps.spreadsheet`. Đổi tên tab đầu thành `Testing Scope` (`updateSheetProperties`). Lưu `id`, `url` vào state.
3. Ghi nội dung bằng **một** lệnh `update_values` (range `Testing Scope!A1`), các mục xếp chồng:

```
TESTING SCOPE — <TASK_ID> — <Tên task>
(dòng trống)
1. Thông tin task và mô tả thay đổi
Hạng mục | Nội dung
Tên task / Tính năng | ...
Task link | ...
Tester phụ trách | ...
Ngày lập scope | dd/mm/yyyy
Mô tả thay đổi / Mục tiêu | ...
(dòng trống)
2. Các yêu cầu / Hành vi cần kiểm thử
Mã | Yêu cầu / Hành vi cần kiểm thử | Kết quả mong đợi chính | Ưu tiên
YC-01 | ...
(dòng trống)
3. Đối tượng và điều kiện kiểm thử
Nhóm điều kiện | Đối tượng / Cấu hình cần test | Lý do cần kiểm thử
...
4. Khu vực liên quan cần kiểm tra lại
Khu vực / Luồng liên quan | Nội dung cần kiểm tra lại | Lý do / Liên hệ với thay đổi
...
5. Trường hợp biên và rủi ro cần chú ý
Tình huống / Rủi ro | Kết quả cần đảm bảo | Ưu tiên
...
6. Ngoài phạm vi kiểm thử
Nội dung không kiểm thử | Lý do / Căn cứ loại trừ
...
```

4. Định dạng bằng **một** lệnh `update_spreadsheet`: tiêu đề mục in đậm, hàng header nền xám nhạt + đậm, cột A–D wrap text, độ rộng cột ~ 220/380/320/90 px, đóng băng dòng 1. Không cần đẹp hơn thế.

## 3. Share + gắn vào task (chỉ lần tạo file)

1. Google Drive `share_file` với `permissionId = "anyoneWithLink"`, `role = "reader"`. Trên Antigravity: **hỏi user một lần** trước bước này ("Bật link công khai chỉ xem cho Sheet này?"), gom chung lượt với các câu "Cần xác nhận" ở mục 4, vì plugin Google ở đó chỉ cho tạo link công khai khi user nói rõ; user từ chối → bỏ qua, ghi vào "Bạn cần làm tay".
2. Assignee có email → `share_file` `role = "writer"` từng người. Không lấy được email → ghi vào danh sách việc user làm tay.
3. Mô tả task: thêm khối dưới đây vào **cuối** mô tả hiện có (đọc lại `markdown_description` trước, giữ nguyên toàn bộ nội dung cũ, có link rồi thì bỏ qua):

```
### Tài liệu kiểm thử
- UI/UX Test (Testing Scope + Testcases): <url>
```

Ghi bằng `clickup_update_task` `markdown_description`. Mô tả gốc có ảnh hoặc định dạng mà markdown có thể làm mất → **không sửa mô tả**, thay bằng comment `clickup_create_task_comment` chứa khối trên, và ghi chú vào báo cáo.

## 4. Hỏi lại điểm mơ hồ

Gom mọi ô "Cần xác nhận" thành câu hỏi (tối đa 4 câu / lượt, hỏi dạng lựa chọn khi có lựa chọn rõ (Claude Code: AskUserQuestion), còn lại hỏi trong chat). Cập nhật Sheet theo câu trả lời. Lặp đến khi hết, hoặc user nói "chốt".

## 5. Kết thúc

- State: `phases_done += "scope"`.
- Trả về đúng như prompt gốc yêu cầu: link Sheet, link task, điểm còn cần xác nhận / bước chưa hoàn tất.
