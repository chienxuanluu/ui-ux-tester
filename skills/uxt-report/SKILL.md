---
name: uxt-report
description: Giai đoạn 4 của /ui-ux-tester — in báo cáo cuối bằng tiếng Việt từ state.json và findings: subtask đã tạo, phần đã khớp, phần chưa kiểm tra kèm lý do, việc user cần làm tay. Cũng dùng khi dừng giữa chừng.
user-invocable: false
context: fork
agent: general-purpose
model: sonnet
effort: low
background: false
---

# Báo cáo

Đầu vào: `$ARGUMENTS` (task ID, kèm giai đoạn và lý do nếu dừng giữa chừng). Trên Claude Code, skill này chạy trong **subagent riêng (Sonnet, effort low)**, không thấy hội thoại: lấy mọi số liệu từ file bên dưới. Kết quả trả về chỉ là khung báo cáo, lệnh điều phối in lại nguyên văn. Trên Antigravity: xem [platform-tools.md](../uxt-preflight/references/platform-tools.md), mục subagent. Thấy nguyên chữ `$ARGUMENTS` (nền tảng không tự thay) → lấy tham số từ tin nhắn của user hoặc lời giao việc.

State: `.ui-ux-tester/<TASK_ID>/state.json`. Chỉ đọc `state.json` và `RUN/findings.json` (không gọi lại ClickUp / Figma, trừ khi cần link subtask chưa có trong state).

In đúng khung này, bỏ mục rỗng:

```
## Kết quả UI/UX test — <Tên task> (<link task>)

Tài liệu: <link Google Sheet>
Giai đoạn đã xong: scope ✓ · testcase ✓ · execute ✓

### Bug đã tạo (<n>)
- [<Tên subtask>](<link>) — <số ảnh> ảnh — case <TC-xxx, ...>

### Đã khớp design
- <Section>: <tóm tắt ngắn những gì đã so và khớp>

### Cần xác nhận (chưa tạo bug)
- <Lệch toàn trang (global): màu / font / letter-spacing — design vs demo, các section> — chủ định hay lỗi?
- <Khác do nội dung / dữ liệu store> — có phải lỗi theme?

### Case Fail không có bug
- <TC-xxx> — lý do (chờ xác nhận / trùng bug <link> / bug Reject). Mục này phải rỗng hoặc có lý do cho từng case.

### Kết quả kiểm lại <dd/mm> (khi chạy recheck)
- Còn lệch (<n>): [<Tên bug mới>](<link>) — trùng bug cũ cũng được, coi như chưa fix xong
- Cần xác nhận: <global / content>
- Không còn thấy lệch nào khác → các bug cũ không có trong danh sách trên coi như đã sửa

### Ghi chú (lệch nhỏ, không tạo bug)
- <Section / phần tử>: <design> vs <demo> — lý do không tạo bug (≤1px / ≤0.05em / line-height Auto)

### Chưa kiểm tra
- <Phần> — <lý do: không có frame Figma tablet, cần đăng nhập, demo lỗi tải, ...>

### Bug không xử lý
- <Subtask> — trạng thái Reject, không sửa / đã có sẵn, không tạo trùng

### Bạn cần làm tay
- <việc cụ thể: xoá ảnh thừa trong Attachments của <subtask>, share quyền sửa Sheet cho <người>, kết nối <connector>, nhập mật khẩu storefront, ...>

### Test case
Tổng <n>: Pass <a> · Fail <b> · Not Run <c> · Cần xác nhận <d>
```

Quy tắc: số liệu đếm từ state / Sheet thật, không ước lượng. Link ClickUp viết dạng markdown `[tên](url)`, không để URL trần. Dừng giữa chừng → thêm dòng đầu `⚠️ Dừng ở giai đoạn <x>: <lý do>` và lệnh để chạy tiếp (`/ui-ux-tester <task> <giai đoạn>`).
