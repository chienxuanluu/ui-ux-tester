# Workflow

1. Sinh testing scope (gen_testing_scope.md)[./gen_testing_scope.md]
2. Trong quá trình sinh testing scope -> sẽ trao đổi , hỏi lại điểm mơ hồ 
3. Trả lời hết -> hoàn thiện xong testing scope
4. Chạy sinh test case (gen_testcase.md)[./gen_testcase.md]
5. Trong quá trình sinh test case cũng có thể trao đổi, hỏi lại điểm mơ hồ
6. Trả lời hết -> hoàn thiện xong test case (2710_testing_scope_mau_pham_vi_kiem_thu_cho_team_tester.md)[./2710_testing_scope_mau_pham_vi_kiem_thu_cho_team_tester.md] (testcase_format_sheet.csv)[./testcase_format_sheet.csv]
7. Tiếp theo sinh promt excute test 
8. cái link figma, clone ra space riêng (owner), xong login vào cho đọc


## promt
``` 
Test ClickUp task [TASK_ID] theo testcase trong task (đọc mô tả, link Figma/demo, testcase, comment và các quy ước riêng của task).

**Cách so sánh**
- Đặt demo cùng chiều rộng với frame Figma (thường 1440px), không so khi khác kích thước; trả viewport về mặc định khi xong.
- Gặp password store hoặc đăng nhập Figma thì dừng và nhờ tôi nhập, không tự nhập.
- So từng section từ trên xuống, ảnh Figma và demo cạnh nhau, tìm: thiếu/thừa phần tử, text sai chính tả hoặc text lặp, sai kích thước ảnh, độ rộng container, trạng thái mặc định, responsive tablet/mobile.
- Kiểm tra từng text: font-size, font-weight, line-height, color, và font-family (bỏ qua font-family nếu tên task có chữ Wireframe). Đọc Figma ở panel Typography/Fill, đọc demo bằng getComputedStyle.
- Line-height luôn quy đổi và ghi theo đơn vị em (line-height px chia font-size px; ví dụ 25.2px với chữ 14px = 1.8em, 150% = 1.5em). So sánh giá trị em của Figma với em của demo, và ghi cả hai theo em (có thể kèm px trong ngoặc).
- Lệch quá nhỏ do làm tròn hoặc line-height "Auto" thì chỉ ghi chú, không tạo bug.

**Mỗi điểm lệch**
- Chụp Figma và demo của vùng đó, ghép cạnh nhau, khoanh vùng lỗi (xanh = design, đỏ = demo).
- Ghi chú nằm hoàn toàn trong ảnh, chữ to dễ đọc ngay cả khi ảnh thu nhỏ trong mô tả: nhãn ngắn cạnh vùng khoanh, và 3 dòng dưới ảnh: `DESIGN: ...` (xanh), `DEMO: ...` (đỏ), `=> Kết luận lỗi` (đen), kèm giá trị cụ thể (ví dụ 14px/1.5em/#1A1A1A vs 14px/1.8em/#6B6B6B). Line-height ghi theo em.
- Tạo subtask Bug trong chính task này, tên dạng `[Bug] <vị trí>: <lỗi, demo vs design>` (line-height trong tên cũng ghi theo em, ví dụ "line-height 1.8em, design 1.5em").
- Mô tả subtask CHỈ chứa ảnh đã khoanh, không viết thêm chữ. Chèn ảnh trực tiếp vào mô tả bằng giao diện web ClickUp (API không nhúng được ảnh): xóa mô tả, mở subtask trên web, chèn ảnh qua input upload của editor. Chỉ upload ảnh cuối, không upload ảnh gốc chưa khoanh.
- Các lỗi cùng loại gộp thành 1 subtask (có thể nhiều ảnh trong 1 mô tả). Kiểm tra subtask hiện có trước để không tạo trùng; subtask đang ở trạng thái Reject thì không sửa.

**Báo cáo cuối (tiếng Việt):** danh sách subtask đã tạo, phần đã khớp, phần chưa kiểm tra kèm lý do, việc tôi cần làm tay (ví dụ xóa ảnh thừa trong Attachments).
```

# Required
1. Kết hợp speckit, graphify (nếu test trên project có source code để đọc map code nhanh hơn)
2. Kết hợp estimated effort cho từng task để tối ưu budget 
3. Nghiên cứu kết hợp https://github.com/mksglu/context-mode để tiết kiệm token mức tối đa 
4. Áp dụng rules branch git hub khi làm việc


# Output
1. Một bộ plugin tester kit