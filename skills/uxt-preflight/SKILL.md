---
name: uxt-preflight
description: Giai đoạn 0 của /ui-ux-tester — kiểm tra connector (ClickUp, Google Drive/Sheets, Figma, Chrome), đọc ClickUp task, tìm link Figma/demo/Sheet, tạo hoặc đọc state.json và trả danh sách thiếu. Tải trước mọi giai đoạn khác.
user-invocable: false
context: fork
agent: general-purpose
model: sonnet
effort: low
background: false
---
> Tên tool ghi theo Claude Code. Nền tảng khác (vd. Antigravity `agy`): tra [platform-tools.md](references/platform-tools.md).


# Preflight

Mục tiêu: biết chắc đủ điều kiện chạy giai đoạn kế tiếp, với ít tool call nhất.

Đầu vào: `$ARGUMENTS` (task ID hoặc link ClickUp, kèm "làm mới" nếu user yêu cầu).

Trên Claude Code, skill này chạy trong **subagent riêng (Sonnet, effort low)**: không thấy hội thoại, mọi thứ lấy từ `$ARGUMENTS` và `state.json`. Subagent **không hỏi user**: ghi đủ mục thiếu vào phần trả về (mục 5), lệnh điều phối sẽ hỏi. Thư mục plugin: `${CLAUDE_PLUGIN_ROOT}`. Trên Antigravity: xem platform-tools.md, mục subagent. Thấy nguyên chữ `$ARGUMENTS` (nền tảng không tự thay) → lấy tham số từ tin nhắn của user hoặc lời giao việc.

## 1. State

Đường dẫn: `.ui-ux-tester/<TASK_ID>/state.json` (thư mục làm việc hiện tại). Có rồi → đọc, **chỉ làm lại** các bước bên dưới cho mục còn trống hoặc khi user yêu cầu làm mới. Chưa có → tạo theo mẫu:

```json
{
  "task": { "id": "", "custom_id": "", "name": "", "url": "", "workspace_id": "", "list_id": "", "status": "", "page_type": "" },
  "inputs": { "figma": [], "demo": [], "spreadsheet": null },
  "connectors": { "clickup": false, "drive": false, "sheets": false, "figma": false, "chrome": false, "context_mode": false, "graphify": false },
  "size": { "figma_sections": null, "testcases": null },
  "phases_done": [],
  "bugs": [],
  "notes": []
}
```

`inputs.figma[]`: `{ "url", "fileKey", "nodeId", "label" }`. `inputs.demo[]`: `{ "url", "label" }`. `inputs.spreadsheet`: `{ "id", "url" }`.

## 2. Connector

Xác định nền tảng trước (xem platform-tools.md), ghi vào `state.notes`. Kiểm tra connector bằng cách tìm tool (Claude Code: ToolSearch một lần, gộp truy vấn; Antigravity: theo mục "Kiểm tra connector trên Antigravity" bên dưới), không gọi thử tool ghi:

| Connector | Dấu hiệu | Cần cho | Thiếu thì |
|---|---|---|---|
| ClickUp | `clickup_get_task` | mọi giai đoạn | **Dừng.** Nhờ user kết nối ClickUp |
| Google Drive | `create_file`, `share_file` của Google Drive | scope, testcase | **Dừng trước scope.** Hỏi user kết nối Google Drive |
| Google Sheets | `update_values`, `get_values` của Google Sheets | scope, testcase, execute (đọc case) | **Dừng trước scope.** Hỏi user kết nối Google Sheets |
| Figma REST | biến `FIGMA_TOKEN` có giá trị (kiểm bằng `[ -n "$FIGMA_TOKEN" ]`, **không in token**) | mọi giai đoạn đọc Figma | Không chặn: dùng Figma MCP. Gợi ý user đặt token để tránh hạn mức MCP |
| Figma MCP | `get_screenshot`, `get_metadata` | dự phòng khi không có token | Cả REST và MCP đều không có → hỏi user: kết nối Figma, hay dùng trình duyệt (cần đồng ý) |
| Trình duyệt | Claude Code: Claude in Chrome (`mcp__claude-in-chrome__*`); Antigravity: `node` + Chrome cho `scripts/demo-measure.mjs` | execute | Claude Code: built-in browser cho trang localhost; trang khác → báo user |
| context-mode | tool tên chứa `ctx_` hoặc `context-mode` | tuỳ chọn | Ghi note; dùng nguyên tắc script-trả-JSON-gọn |
| graphify | thư mục có `graphify-out/` | tuỳ chọn (scope) | Bỏ qua |

### Kiểm tra connector trên Antigravity

- Drive, Sheets: plugin `gdrive`, `gsheets` (lệnh CLI, **không phải** MCP). `gdrive auth status`, `gsheets auth status` → đăng nhập rồi là ✓. Không thấy lệnh → làm theo mục Setup trong skill của plugin đó. Plugin chưa cài → thiếu, nhờ user cài.
- ClickUp: có tool của plugin `clickup` trong danh sách tool.
- Không thấy trong danh sách tool → `agy plugin list` để phân biệt "chưa cài" với "chưa đăng nhập".
- **Không chạy `agy mcp list`, không đọc `mcp_config.json`**: cả hai chứa API key ở dạng chữ thường.

Kiểm tra thêm `node` (cho `scripts/annotate.mjs`) và Chrome tại `/Applications/Google Chrome.app` hoặc biến `CHROME_PATH`. Thiếu → ghi vào danh sách thiếu của giai đoạn execute.

## 3. Đọc task

1. **Workspace**: link dạng `app.clickup.com/t/<workspace_id>/<task_id>` → lấy `workspace_id` từ link. Link không có (`/t/<task_id>`) và tài khoản có nhiều workspace (lỗi "Multiple workspaces available") → thử `clickup_get_task` lần lượt từng workspace trong thông báo lỗi đến khi thấy task. Ghi `task.workspace_id`; **mọi** lệnh ClickUp sau đó (mọi giai đoạn) truyền `workspace_id` này.
2. `clickup_get_task` (kèm subtasks). Ghi `task.*`. `task.page_type` = loại trang (Home / Collection / Product / Blog / Contact / Landing / khác) suy từ tên task + Figma, dùng để chọn nhóm checklist chung.
3. `clickup_get_task_comments` — chỉ quét tìm link và quy ước riêng (vd. "bỏ qua mobile"), ghi tóm tắt một dòng vào `notes`.
4. Tìm link trong mô tả + comment + custom field:
   - Figma: `figma.com/design/<fileKey>/...?node-id=<a-b>` → `nodeId = a:b`. Link không có `node-id` → ghi thiếu ("cần link Figma selection").
   - Demo: link storefront / preview / staging / localhost không phải Figma, ClickUp, Google.
   - Sheet: link `docs.google.com/spreadsheets/d/<id>` dưới tiêu đề `Tài liệu kiểm thử` hoặc tên `UI/UX Test — <TASK_ID>`.
4. Đã có subtask `[Bug] …` → nạp vào `bugs` (id, tên, trạng thái) để giai đoạn execute không tạo trùng.

**Khi `$ARGUMENTS` có `recheck`**: `state.json` đã có `task` + `inputs` → bỏ qua cả mục 3 (không đọc lại task, comment, subtask), chỉ kiểm connector và cache Figma. Không nạp bug cũ.

## 4. Kích thước (để chỉnh effort)

- **Lấy Figma vào cache ngay tại đây** (một lần cho cả task): có `FIGMA_TOKEN` → chạy `node "<PLUGIN_DIR>/scripts/figma-fetch.mjs" --file <fileKey> --node <nodeId>... --out .ui-ux-tester/<TASK_ID>/figma` (cache có rồi thì script trả ngay, không gọi API). `<PLUGIN_DIR>`: theo bảng trong platform-tools.md (Claude Code: `CLAUDE_PLUGIN_ROOT` hoặc tìm trong `~/.claude/plugins`; Antigravity: tìm trong `~/.gemini/config/plugins`); ghi vào `state.notes`.
- `size.figma_sections`: số section trong `frame.json`. Không có token → `get_metadata` frame gốc (một lần), đếm con trực tiếp.
- `size.testcases`: nếu đã có Sheet → đếm dòng có ID ở tab `Testcases`.

## 5. Trả về (ngắn)

```
Task: <tên> (<id>) — <trạng thái>
Figma: <n> link | Demo: <n> link | Sheet: có/chưa
Connector: ClickUp ✓ Drive ✓ Sheets ✗ Figma ✓ Chrome ✓ context-mode ✗
Giai đoạn đã xong: <...>
Thiếu (chặn): <...>
Thiếu (không chặn): <...>
```

Có mục **thiếu (chặn)** cho giai đoạn sắp chạy → dừng và ghi rõ ở dòng "Thiếu (chặn)" (lệnh điều phối hỏi user). Không tự tạo link, không đoán node-id. Chỉ trả đúng khối trên, không kèm log hay nội dung task.
