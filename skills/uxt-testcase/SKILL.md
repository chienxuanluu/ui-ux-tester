---
name: uxt-testcase
description: Giai đoạn 2 của /ui-ux-tester — sinh hoặc cập nhật test case từ Testing Scope đã chốt, ghi vào tab "Testcases" của Google Sheet của task theo đúng format mẫu. Hỏi lại các điểm "Cần xác nhận".
user-invocable: false
effort: medium
---
> Tên tool ghi theo Claude Code. Nền tảng khác (vd. Antigravity `agy`): tra [platform-tools.md](../uxt-preflight/references/platform-tools.md).


# Test case

Nội dung chuyên môn theo **[references/prompt.md](references/prompt.md)** (đối chiếu nguồn, xác định case, quy tắc viết, tách/gộp, liên kết YC, ưu tiên, thông tin chưa rõ, tự kiểm tra). Skill này **ghi đè** phần lưu trữ: dùng tab `Testcases` trong cùng Google Sheet với scope.

## 1. Đầu vào

- **Scope**: đọc lại tab `Testing Scope` bằng `get_values` (bản user đã sửa), không dùng bản trong hội thoại.
- Task + Figma + code: như prompt gốc, nhưng chỉ đọc phần chưa có trong state.
- Không có Sheet hoặc scope chưa có trong `phases_done` → dừng, đề nghị chạy `scope` trước.

## 2. Tạo tab `Testcases`

Ưu tiên giữ format của **sheet mẫu gốc** (có dropdown, định dạng):

1. Google Sheets `copy_sheet_to_another_spreadsheet` từ spreadsheet mẫu `1Itc4RKgAPV_5GnnPjV0vq7LICid9clJjwHVRiEo82Jg`, sheetId `28251878`, sang Sheet của task. Đổi tên tab thành `Testcases`. Đọc header + dropdown thật bằng `get_spreadsheet` / `get_values`, xoá dữ liệu ví dụ (giữ header).
2. Không copy được (không có quyền đọc mẫu) → tạo tab mới (`addSheet` title `Testcases`) theo **[references/format.csv](references/format.csv)**:
   - Dòng 1: `Testcase`. Dòng 4: `ID | Test describe | | Pre-condition | Steps | Expected Results | Priority | Status | Status Dev Self Check`. Dòng 5: `| Test Item | Test scenario |`. Gộp ô `Test describe` (B4:C4).
   - Dropdown `Priority`: `Cao, Vừa, Thấp`. Dropdown `Status`: `Not Run, Pass, Fail, Blocked, Cần xác nhận`. Ghi chú vào báo cáo: đã dùng format dự phòng.
   - Tab đã tồn tại → dùng lại, đọc case hiện có, giữ ID và kết quả đã ghi.

## 3. Ghi case

- Dữ liệu từ dòng 6. ID dạng `TC-001`. `Test Item` = khu vực/section (vd. `Header`, `Hero banner`); `Test scenario` bắt đầu bằng mã liên kết `[YC-01]`, `[Scope 4]`, `[Scope 5]`.
- Steps: `Step 1: …` xuống dòng `Step 2: …` trong cùng ô. Expected Results đánh số theo step khi có nhiều kết quả.
- Case UI/UX so với Figma: Expected ghi giá trị lấy từ cache `RUN/figma/<frame>/texts.json` (font-size/weight, line-height theo **em**, màu hex, kích thước) — đây là căn cứ cho giai đoạn execute. Không gọi Figma MCP để lấy giá trị ở giai đoạn này; chưa có cache thì để giá trị cho giai đoạn execute đo.
- Status = `Not Run`; để trống các cột kết quả. Case chờ xác nhận: Status = `Cần xác nhận` (nếu có trong dropdown), Expected = `Cần xác nhận: <câu hỏi>`.
- Ghi bằng **một** `update_values` với range bắt đầu từ **dòng dữ liệu đầu tiên** (dòng 6 với format mẫu; với sheet copy từ mẫu gốc thì đọc lại header để xác định), **không bao giờ** gồm các dòng header. Bổ sung case → `append_values`. Định dạng wrap text + độ rộng cột bằng một `update_spreadsheet`. Ghi xong đọc lại dòng header: bị đổi → khôi phục ngay.
- Task UI/UX (so với Figma): **không** viết case suy đoán khó chạy trong giai đoạn execute (chặn CDN, throttle mạng, FOUT, dữ liệu giả 1 item…) trừ khi scope yêu cầu rõ; thay vào đó thêm case từ checklist chung của team theo `task.page_type` (chính tả, hover, link, badge, giá sale, lặp nội dung) — xem `../uxt-execute/references/team-checklist.md`.

## 4. Hỏi lại + kết thúc

- Gom "Cần xác nhận" và rủi ro cao ngoài scope → hỏi user (tối đa 4 câu / lượt), cập nhật Sheet, lặp đến khi chốt.
- State: `size.testcases = <số case>`, `phases_done += "testcase"`.
- Trả về: link Sheet, link task, tổng số case + số case theo ưu tiên (đếm từ dòng thật), điểm cần xác nhận / bước chưa xong. Không in lại toàn bộ case.
