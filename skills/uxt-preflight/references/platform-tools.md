# Đối chiếu công cụ theo nền tảng

Các skill của ui-ux-tester mô tả **hành động** và ghi tên tool theo Claude Code. Trên nền tảng khác, dùng tool có cùng chức năng theo bảng dưới. Không có tool tương đương → báo user, không tự làm cách khác (nhất là việc ghi lên ClickUp / Google).

## Nhận biết nền tảng

- **Claude Code**: có tool `Skill`, `AskUserQuestion`, `ToolSearch`.
- **Antigravity** (App, CLI `agy`, IDE): có `run_command`, `view_file`, `write_to_file`; plugin nằm ở `~/.gemini/config/plugins/` hoặc `.agents/plugins/`.

Ghi nền tảng vào `state.notes` ở preflight.

## Bảng đối chiếu

| Hành động | Claude Code | Antigravity |
|---|---|---|
| Tìm tool / kiểm tra connector | `ToolSearch` | Danh sách tool đang có; `gdrive auth status`, `gsheets auth status`; `agy plugin list`. **Không chạy `agy mcp list`** (in cả API key) |
| Hỏi user có lựa chọn | `AskUserQuestion` | `ask_question` nếu có trong danh sách tool; không có → hỏi trong chat, đánh số lựa chọn, chờ trả lời |
| Đổi effort / model | Tự áp theo frontmatter skill (`effort`, `context: fork` + `model`); ưu tiên cao nhất là biến `CLAUDE_CODE_EFFORT_LEVEL` | Không đọc frontmatter: báo mức đề xuất, user tự đổi model trong app hoặc chạy lại `agy --effort <mức>` |
| Subagent (preflight, report) | Skill `context: fork` + `model: sonnet` | `invoke_subagent` loại `self`, giao: tên skill + tham số, dặn chỉ trả khối kết quả. Không gọi được → chạy ngay trong phiên |
| Theo dõi các bước | task list của app | task artifact (markdown checklist) |
| Chạy lệnh shell / script | `Bash` | `run_command` |
| Đọc / ghi file | `Read` / `Write` | `view_file` / `write_to_file` |
| Thư mục plugin (`<PLUGIN_DIR>`) | `CLAUDE_PLUGIN_ROOT`, hoặc `find ~/.claude/plugins -path '*ui-ux-tester*' -name annotate.mjs` | `find ~/.gemini/config/plugins .agents/plugins -path '*ui-ux-tester*' -name annotate.mjs` |
| ClickUp | connector ClickUp (`clickup_get_task`, `clickup_create_task`, `clickup_update_task`, `clickup_request_attachment_upload`, …) | plugin `clickup`; dùng tool cùng chức năng |
| Google Drive (tạo file, share) | connector Google Drive (`create_file`, `share_file`) | plugin `gdrive`: `gdrive mutate share <id> --type anyone --role reader`, `gdrive mutate share <id> --email <email> --role writer` |
| Google Sheets (đọc/ghi ô, định dạng) | connector Google Sheets (`get_values`, `update_values`, `update_spreadsheet`, `copy_sheet_to_another_spreadsheet`) | plugin `gsheets`: xem bảng dưới |
| Figma | `scripts/figma-fetch.mjs` (REST) → Figma MCP | `scripts/figma-fetch.mjs` (REST) → Figma MCP / Framelink Figma MCP |
| Demo: đo style, đổi viewport, chụp màn hình | Claude in Chrome (`navigate`, `resize_window`, `javascript_tool`, `computer screenshot save_to_disk`) | `node scripts/demo-measure.mjs` (execute mục 2b). Trình duyệt sẵn có chỉ để xem bằng mắt: bản trong App không chạy được JS tuỳ ý |
| Ghép + khoanh ảnh | `node scripts/annotate.mjs` | như Claude Code (cần `node` + Chrome) |

### Google Sheets trên Antigravity

Đọc skill `gsheets` trước lần dùng đầu; xem cờ chính xác bằng `gsheets mutate <lệnh> --help`, không đoán.

| Tool trong skill | Lệnh |
|---|---|
| Tạo file | `gsheets mutate create --title "<tên>"` |
| `get_values` | `gsheets readonly read <id> '<Tab>!A1:B10'` |
| `update_values` | `gsheets mutate write <id> '<Tab>!A1' …`; nội dung nhiều dòng hoặc có `,` `\|` → `gsheets mutate batch <id> -f <file.json>` |
| `append_values` | `gsheets mutate append` |
| `update_spreadsheet` (gộp nhiều định dạng) | `gsheets mutate raw-batch <id> -f <file.json>` |
| `copy_sheet_to_another_spreadsheet` | `gsheets mutate copy-sheet <id mẫu> --sheet-id <gid> --dest <id Sheet của task>` |
| Dropdown | `gsheets mutate data-validation <id> '<Tab>!H6:H200' --values "…"` |

## Khác biệt cần chú ý trên Antigravity

- **Đăng nhập**: ClickUp, Drive, Sheets do user tự đăng nhập trên thẻ plugin; agent không nhập hộ, không hỏi token.
- **Link công khai**: hỏi user một lần trước khi share "ai có link đều xem" (xem skill `uxt-testing-scope` mục 3).
- **Tên tool khác**: đọc mô tả tool trước khi dùng, không đoán tham số. Tool thiếu chức năng → làm các bước còn lại, đưa phần thiếu vào "Bạn cần làm tay".
- **Ảnh vào mô tả subtask**: phụ thuộc plugin ClickUp có upload attachment hay không; không có → hỏi user như skill execute mô tả.
- **Figma**: ưu tiên `figma-fetch.mjs` với `FIGMA_TOKEN` (Framelink cũng dùng token, nên gọi thẳng script sẽ ít request hơn). App mở từ Dock có thể không thấy biến đặt trong `~/.zshrc`: preflight báo thiếu token dù terminal có → nhờ user mở App từ terminal hoặc dùng `agy`.
