# CLAUDE.md — ui-ux-tester

Project xây bộ plugin **tester kit** cho Claude Code: từ một ClickUp task, sinh Testing Scope → Test case → chạy UI/UX test so với Figma → tạo subtask Bug → báo cáo.

Rules global (`~/.claude/CLAUDE.md`) vẫn áp dụng; file này chỉ bổ sung/ghi đè cho project.

## Cấu trúc

- Plugin: `.claude-plugin/`, `plugin.json` (Antigravity), `skills/` (`ui-ux-tester` là lệnh chính, `uxt-*` là từng giai đoạn), `scripts/`, `tests/` — xem [README.md](README.md) và [docs/spec.md](docs/spec.md).

- `tai_lieu_tham_khao/` — tài liệu nguồn (prompt gốc, mẫu, format). Chỉ đọc làm căn cứ, không sửa nội dung prompt gốc nếu chưa được yêu cầu.
  - `index.md` — workflow tổng và prompt execute test.
  - `gen_testing_scope.md`, `gen_testcase.md` — prompt sinh scope / test case.
  - `2710_testing_scope_mau_...md` — mẫu Testing Scope (6 mục).
  - `testcase_format_sheet.csv` — format cột test case.

## Quy ước làm việc

1. **Ngôn ngữ**: tài liệu, báo cáo, test case viết tiếng Việt; giữ nguyên label giao diện và thuật ngữ kỹ thuật.
2. **Effort**: theo mục 3 rules global — chia đợt, đề xuất mức trước mỗi đợt.
3. **Git**: `main` là nhánh chính, không làm trực tiếp trên `main`. Mỗi việc tách branch `feat/*`, `fix/*` (docs dùng `docs/*`) → xong tạo PR → merge vào `main`.
4. **Figma**: user tự clone file về space riêng và gắn link selection vào ClickUp task. Luôn đọc bằng Figma MCP trước; MCP lỗi thì **hỏi trước** khi chuyển sang trình duyệt.
5. **Trình duyệt**: hỏi trước khi mở (trang nào, để làm gì). Gặp đăng nhập / password store thì dừng, nhờ user tự nhập.
6. **ClickUp**: mọi thao tác (đọc task, tạo subtask, comment, attach ảnh) qua ClickUp connector. Subtask trạng thái Reject thì không sửa.
7. **Google Sheet**: Testing Scope và Test case lưu trên Google Sheet qua Google connector. Trước khi làm phải kiểm tra connector đã kết nối; chưa có thì **dừng và hỏi** user. Tạo xong → bật share (ai có link đều xem được) → gắn link vào ClickUp task.
8. **Ngưỡng lệch**: lệch ≤1px hoặc ≤0.05em (do làm tròn), spacing / icon ≤2px và line-height "Auto" chỉ ghi chú, không tạo bug.
9. **Tiết kiệm token**: ưu tiên đọc có chọn lọc (graphify nếu project test có source code; context-mode cho output lớn), không dump toàn bộ file/DOM vào context.
10. **Không tự làm thay user**: những việc tool không làm được (đăng nhập, quyền truy cập, xóa attachment thừa…) liệt kê vào báo cáo cuối.
