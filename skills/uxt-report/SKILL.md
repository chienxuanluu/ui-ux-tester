---
name: uxt-report
description: Giai đoạn 4 của /ui-ux-tester — in báo cáo cuối bằng tiếng Việt từ state.json và findings: subtask đã tạo, phần đã khớp, phần chưa kiểm tra kèm lý do, việc user cần làm tay. Cũng dùng khi dừng giữa chừng.
user-invocable: false
---

# Báo cáo

Chỉ đọc `state.json` và `RUN/findings.json` (không gọi lại ClickUp / Figma, trừ khi cần link subtask chưa có trong state).

In đúng khung này, bỏ mục rỗng:

```
## Kết quả UI/UX test — <Tên task> (<link task>)

Tài liệu: <link Google Sheet>
Giai đoạn đã xong: scope ✓ · testcase ✓ · execute ✓

### Bug đã tạo (<n>)
- [<Tên subtask>](<link>) — <số ảnh> ảnh — case <TC-xxx, ...>

### Đã khớp design
- <Section>: <tóm tắt ngắn những gì đã so và khớp>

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
