# Đối chiếu công cụ theo nền tảng

Các skill của ui-ux-tester mô tả **hành động** và ghi tên tool theo Claude Code. Trên nền tảng khác, dùng tool có cùng chức năng theo bảng dưới. Không có tool tương đương → báo user, không tự làm cách khác (nhất là việc ghi lên ClickUp / Google).

## Nhận biết nền tảng

- **Claude Code**: có tool `Skill`, `AskUserQuestion`, `ToolSearch`.
- **Antigravity (`agy`)**: có `run_command`, `view_file`, `write_to_file`; plugin nằm ở `~/.gemini/config/plugins/` hoặc `.agents/plugins/`.

Ghi nền tảng vào `state.notes` ở preflight.

## Bảng đối chiếu

| Hành động | Claude Code | Antigravity (agy) |
|---|---|---|
| Tìm tool / kiểm tra connector | `ToolSearch` | Xem danh sách tool đang có; `agy mcp list` (qua `run_command`) |
| Hỏi user có lựa chọn | `AskUserQuestion` | Hỏi trong chat, đánh số lựa chọn, chờ trả lời |
| Đổi effort / model | Tự áp theo frontmatter skill (`effort`, `context: fork` + `model`) và subagent `agents/uxt-style-collector.md`; ưu tiên cao nhất là biến `CLAUDE_CODE_EFFORT_LEVEL` | Không đổi được trong phiên: báo mức đề xuất, user tự chạy lại với `agy --effort <low\|medium\|high>` nếu muốn |
| Subagent (preflight, report, thu style) | Skill `context: fork`, Agent tool với `ui-ux-tester:uxt-style-collector` | Không có: chạy ngay trong phiên |
| Theo dõi các bước | task list của app | task artifact (markdown checklist) |
| Chạy lệnh shell / script | `Bash` | `run_command` |
| Đọc / ghi file | `Read` / `Write` | `view_file` / `write_to_file` |
| Thư mục plugin (`<PLUGIN_DIR>`) | `CLAUDE_PLUGIN_ROOT`, hoặc `find ~/.claude/plugins -path '*ui-ux-tester*' -name annotate.mjs` | `find ~/.gemini/config/plugins .agents/plugins -path '*ui-ux-tester*' -name annotate.mjs` |
| ClickUp | connector ClickUp (`clickup_get_task`, `clickup_create_task`, `clickup_update_task`, `clickup_request_attachment_upload`, …) | MCP ClickUp user tự thêm (`agy mcp add`); dùng tool cùng chức năng |
| Google Drive (tạo file, share) | connector Google Drive (`create_file`, `share_file`) | MCP Google Drive user tự thêm |
| Google Sheets (đọc/ghi ô, định dạng) | connector Google Sheets (`get_values`, `update_values`, `update_spreadsheet`, `copy_sheet_to_another_spreadsheet`) | MCP Google Sheets user tự thêm |
| Figma | `scripts/figma-fetch.mjs` (REST) → Figma MCP | `scripts/figma-fetch.mjs` (REST) → Figma MCP / Framelink Figma MCP |
| Trình duyệt: mở trang, đổi viewport, chạy JS, chụp màn hình | Claude in Chrome (`navigate`, `resize_window`, `javascript_tool`, `computer screenshot save_to_disk`) | Trình duyệt sẵn có của agy; ảnh chụp phải lưu ra file để `annotate.mjs` dùng |
| Ghép + khoanh ảnh | `node scripts/annotate.mjs` | như Claude Code (cần `node` + Chrome) |

## Khác biệt cần chú ý trên agy

- **Không có connector claude.ai**: ClickUp, Google Drive, Google Sheets phải là MCP server trong `~/.gemini/config/mcp_config.json`. Preflight thiếu → dừng, hướng dẫn user thêm; user tự xác thực / nhập token (agent không nhập hộ).
- **Tên tool MCP khác**: đọc mô tả tool trước khi dùng, không đoán tham số. Tool thiếu chức năng (vd. không share được file) → làm các bước còn lại, đưa phần thiếu vào "Bạn cần làm tay".
- **Ảnh vào mô tả subtask**: phụ thuộc MCP ClickUp có upload attachment hay không; không có → hỏi user như skill execute mô tả.
- **Figma**: ưu tiên `figma-fetch.mjs` với `FIGMA_TOKEN` (Framelink cũng dùng token, nên gọi thẳng script sẽ ít request hơn).
