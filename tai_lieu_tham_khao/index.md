# Workflow UI/UX Tester

## Chuẩn bị (user làm tay)

- Clone file Figma ra space riêng (owner), gắn link **Figma selection** vào ClickUp task.
- Đảm bảo task có: mô tả, link demo, acceptance criteria / comment làm rõ.

## Các bước

| # | Bước | Prompt / Mẫu | Đầu ra |
|---|------|--------------|--------|
| 1 | Kiểm tra connector (ClickUp, Google Sheet, Figma); đọc ClickUp task, kiểm tra đủ đầu vào (Figma, demo) | — | Danh sách thiếu (nếu có) |
| 2 | Sinh Testing Scope, hỏi lại điểm mơ hồ đến khi chốt | [gen_testing_scope.md](./gen_testing_scope.md) · mẫu [2710_testing_scope_mau_pham_vi_kiem_thu_cho_team_tester.md](./2710_testing_scope_mau_pham_vi_kiem_thu_cho_team_tester.md) | Google Sheet scope, đã share + gắn link vào task |
| 3 | Sinh Test case từ scope đã chốt, hỏi lại điểm mơ hồ | [gen_testcase.md](./gen_testcase.md) · format [testcase_format_sheet.csv](./testcase_format_sheet.csv) | Google Sheet test case, đã share + gắn link vào task |
| 4 | Execute test: so demo với Figma theo test case | [Prompt execute test](#prompt-execute-test) | Subtask Bug + báo cáo |

**Lấy dữ liệu Figma:** dùng Figma MCP (`get_design_context`, `get_screenshot`, `get_variable_defs`) để lấy giá trị chuẩn nhất. MCP lỗi → **hỏi user trước** khi chuyển sang trình duyệt.

## Prompt execute test

```
Test ClickUp task [TASK_ID] theo testcase trong task (đọc mô tả, link Figma/demo, testcase, comment và các quy ước riêng của task).

**Cách so sánh**
- Đọc Figma bằng Figma MCP trước; MCP lỗi thì hỏi tôi trước khi chuyển sang trình duyệt.
- Đặt demo cùng chiều rộng với frame Figma (thường 1440px), không so khi khác kích thước; trả viewport về mặc định khi xong.
- Gặp password store hoặc đăng nhập Figma thì dừng và nhờ tôi nhập, không tự nhập.
- So từng section từ trên xuống, ảnh Figma và demo cạnh nhau, tìm: thiếu/thừa phần tử, text sai chính tả hoặc text lặp, sai kích thước ảnh, độ rộng container, trạng thái mặc định, responsive tablet/mobile.
- Kiểm tra từng text: font-size, font-weight, line-height, color, và font-family (bỏ qua font-family nếu tên task có chữ Wireframe). Đọc Figma ở panel Typography/Fill (hoặc MCP), đọc demo bằng getComputedStyle.
- Line-height luôn quy đổi và ghi theo đơn vị em (line-height px chia font-size px; ví dụ 25.2px với chữ 14px = 1.8em, 150% = 1.5em). So sánh giá trị em của Figma với em của demo, và ghi cả hai theo em (có thể kèm px trong ngoặc).
- Lệch ≤1px hoặc ≤0.05em do làm tròn, hoặc line-height "Auto", thì chỉ ghi chú, không tạo bug.

**Mỗi điểm lệch**
- Chụp Figma và demo của vùng đó, ghép cạnh nhau, khoanh vùng lỗi (xanh = design, đỏ = demo).
- Ghi chú nằm hoàn toàn trong ảnh, chữ to dễ đọc ngay cả khi ảnh thu nhỏ trong mô tả: nhãn ngắn cạnh vùng khoanh, và 3 dòng dưới ảnh: `DESIGN: ...` (xanh), `DEMO: ...` (đỏ), `=> Kết luận lỗi` (đen), kèm giá trị cụ thể (ví dụ 14px/1.5em/#1A1A1A vs 14px/1.8em/#6B6B6B). Line-height ghi theo em.
- Tạo subtask Bug trong chính task này, tên dạng `[Bug] <vị trí>: <lỗi, demo vs design>` (line-height trong tên cũng ghi theo em, ví dụ "line-height 1.8em, design 1.5em").
- Mô tả subtask CHỈ chứa ảnh đã khoanh, không viết thêm chữ. Chèn ảnh qua ClickUp connector. Chỉ upload ảnh cuối, không upload ảnh gốc chưa khoanh.
- Các lỗi cùng loại gộp thành 1 subtask (có thể nhiều ảnh trong 1 mô tả). Kiểm tra subtask hiện có trước để không tạo trùng; subtask đang ở trạng thái Reject thì không sửa.

**Báo cáo cuối (tiếng Việt):** danh sách subtask đã tạo, phần đã khớp, phần chưa kiểm tra kèm lý do, việc tôi cần làm tay (ví dụ xóa ảnh thừa trong Attachments).
```

## Yêu cầu khi xây plugin

1. Kết hợp speckit; dùng graphify khi project test có source code (map code nhanh hơn).
2. Estimated effort cho từng bước theo độ khó (bảng effort trong rules global), để tối ưu budget.
3. Áp dụng [context-mode](https://github.com/mksglu/context-mode) để tiết kiệm token tối đa.
4. Git: `main` là nhánh chính; làm việc trên `feat/*` / `fix/*` → tạo PR → merge vào `main`.
5. Scope và test case lưu trên Google Sheet (Google connector): kiểm tra kết nối trước, chưa có thì hỏi; tạo xong bật share và gắn link vào task.

## Output

Một plugin **tester kit** ngắn gọn: `/ui-ux-tester <clickup-task>` → đọc task → sinh scope → sinh test case → execute test → báo cáo những gì còn thiếu / cần user làm tay.
