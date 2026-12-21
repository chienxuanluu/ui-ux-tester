# UI/UX Tester Kit

Plugin Claude Code: một lệnh test UI/UX một ClickUp task từ đầu đến cuối.

```
/ui-ux-tester <task-id | link> [scope | testcase | execute | recheck | report]
```

Đọc task → sinh **Testing Scope** → sinh **Test case** (Google Sheet, share link, gắn vào task) → so **demo với Figma** → tạo **subtask Bug** có ảnh khoanh → **báo cáo** những gì còn thiếu.

## Cài đặt

```bash
claude plugin marketplace add chienxuanluu/ui-ux-tester
```

```bash
claude plugin install ui-ux-tester@ui-ux-tester
```

## Dùng trên Antigravity (`agy`)

1. Clone repo, cài plugin từ thư mục:
   ```bash
   git clone https://github.com/chienxuanluu/ui-ux-tester.git ~/ui-ux-tester
   ```
   ```bash
   agy plugin install ~/ui-ux-tester
   ```
2. Thêm MCP server cho **ClickUp**, **Google Drive**, **Google Sheets** (agy không dùng connector của claude.ai). Bạn tự xác thực / nhập token:
   ```bash
   agy mcp add <tên> <command hoặc URL> [args...]
   ```
3. Đặt `FIGMA_TOKEN` (bắt buộc nên có trên agy để đọc Figma qua REST).
4. Trong agy, gọi skill `ui-ux-tester` kèm task ID (lệnh được agy chuyển thành skill).

Khác biệt so với Claude Code (hỏi lựa chọn, effort, trình duyệt, tên tool MCP): xem [platform-tools.md](skills/uxt-preflight/references/platform-tools.md). Cập nhật plugin: `git pull` trong thư mục clone rồi `agy plugin install` lại.

## Cần có

- Connector: **ClickUp**, **Google Drive**, **Google Sheets**, **Figma**; trình duyệt **Claude in Chrome**.
- Chạy phiên Claude Code bằng **Sonnet hoặc Opus**, không dùng Haiku (không đủ tin cậy cho bước chọn phần tử, upload ảnh).
- `node` và Google Chrome (script ghép ảnh dùng Chrome headless; đặt `CHROME_PATH` nếu Chrome ở chỗ khác).
- **Khuyến nghị: `FIGMA_TOKEN`** (Figma → Settings → Security → Personal access token, quyền đọc file). Đặt trong shell, ví dụ `export FIGMA_TOKEN=...` trong `~/.zshrc`. Có token, plugin lấy Figma bằng REST API gọi gộp (~2 request mỗi frame) rồi lưu cache, không tốn hạn mức Figma MCP. Không có token → dùng Figma MCP.
- Tuỳ chọn: [context-mode](https://github.com/mksglu/context-mode) (cần Node ≥ 24.15) để giảm token; graphify khi test project có source code.

## Trước khi chạy (làm tay)

1. Clone file Figma ra space riêng (owner).
2. Gắn link **Figma selection** (có `node-id`) và link demo vào ClickUp task.

## Cấu trúc

| Đường dẫn | Vai trò |
|---|---|
| `commands/ui-ux-tester.md` | Lệnh điều phối, chọn giai đoạn (effort / model đặt sẵn trong frontmatter từng skill) |
| `skills/uxt-preflight` | Kiểm tra connector, đọc task, state |
| `skills/uxt-testing-scope` | Testing Scope (6 mục) → tab `Testing Scope` |
| `skills/uxt-testcase` | Test case → tab `Testcases` |
| `skills/uxt-execute` | So demo với Figma, ảnh khoanh, subtask Bug |
| `skills/uxt-recheck` | Dev đã sửa: test lại một lượt, không đọc bug cũ, lệch còn thấy thì tạo bug mới |
| `skills/uxt-report` | Báo cáo cuối |
| `scripts/annotate.mjs` | Ghép + khoanh ảnh design / demo |
| `scripts/figma-fetch.mjs` | Lấy Figma qua REST (gọi gộp, cache, xử lý 429) |
| `scripts/compare-texts.mjs` | So Figma vs demo: typography, căn lề, số dòng / chữ bị cắt, spacing giữa các phần tử, icon; gộp lỗi cùng loại, chính tả, lệch toàn trang |
| `docs/spec.md` | Spec |

State và ảnh mỗi lần chạy nằm ở `.ui-ux-tester/<TASK_ID>/` trong thư mục đang làm việc.
