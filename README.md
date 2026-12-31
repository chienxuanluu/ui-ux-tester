# UI/UX Tester Kit

Plugin cho Claude Code và Antigravity: một lệnh test UI/UX một ClickUp task từ đầu đến cuối.

```
/ui-ux-tester <task-id | link> [scope | testcase | execute | recheck | report]
```

Đọc task → sinh **Testing Scope** → sinh **Test case** (Google Sheet, share link, gắn vào task) → so **demo với Figma** → tạo **subtask Bug** có ảnh khoanh → **báo cáo** những gì còn thiếu.

Không ghi giai đoạn thì chạy một mạch từ giai đoạn chưa xong; chỉ dừng để hỏi khi có điểm cần xác nhận và một lần trước khi execute.

## Cài đặt

```bash
claude plugin marketplace add chienxuanluu/ui-ux-tester
```

```bash
claude plugin install ui-ux-tester@ui-ux-tester
```

## Dùng trên Antigravity (App, CLI `agy`, IDE)

1. Cài từ GitHub:
   ```bash
   agy plugin install https://github.com/chienxuanluu/ui-ux-tester
   ```
   Không cài từ thư mục clone đang dùng để test: agy chép cả `.ui-ux-tester/` (dữ liệu task) vào plugin.
2. Cài plugin **ClickUp**, **Google Drive**, **Google Sheets** trong mục Plugins của Antigravity rồi tự đăng nhập từng cái.
3. Đặt `FIGMA_TOKEN` (nên có, để đọc Figma qua REST).
4. Mở hội thoại mới, gọi `/ui-ux-tester <task-id>`. Dùng model mạnh, không dùng Flash.

Trang demo được đo bằng Chrome riêng chạy ẩn ([demo-measure.mjs](scripts/demo-measure.mjs)), không cần extension. Trang có mật khẩu: plugin mở một cửa sổ Chrome để bạn tự nhập; phiên đăng nhập lưu ở `~/.ui-ux-tester/chrome-profile` (xoá thư mục này để đăng xuất).

Khác biệt so với Claude Code: xem [platform-tools.md](skills/uxt-preflight/references/platform-tools.md). Cập nhật plugin: chạy lại lệnh cài ở bước 1.

## Cần có

- Connector: **ClickUp**, **Google Drive**, **Google Sheets**, **Figma**; trên Claude Code thêm trình duyệt **Claude in Chrome**.
- Chạy phiên Claude Code bằng **Sonnet hoặc Opus**, không dùng Haiku (không đủ tin cậy cho bước chọn phần tử, upload ảnh).
- `node` và Google Chrome (script ghép ảnh và script đo demo dùng Chrome headless; đặt `CHROME_PATH` nếu Chrome ở chỗ khác).
- **Khuyến nghị: `FIGMA_TOKEN`** (Figma → Settings → Security → Personal access token, quyền đọc file). Đặt trong shell, ví dụ `export FIGMA_TOKEN=...` trong `~/.zshrc`. Có token, plugin lấy Figma bằng REST API gọi gộp (~2 request mỗi frame) rồi lưu cache, không tốn hạn mức Figma MCP. Không có token → dùng Figma MCP.
- Tuỳ chọn: [context-mode](https://github.com/mksglu/context-mode) (cần Node ≥ 24.15) để giảm token; graphify khi test project có source code.

## Trước khi chạy (làm tay)

1. Clone file Figma ra space riêng (owner).
2. Gắn link **Figma selection** (có `node-id`) và link demo vào ClickUp task.

## Cấu trúc

| Đường dẫn | Vai trò |
|---|---|
| `skills/ui-ux-tester` | Lệnh điều phối, chọn giai đoạn (effort / model đặt sẵn trong frontmatter từng skill) |
| `skills/uxt-preflight` | Kiểm tra connector, đọc task, state |
| `skills/uxt-testing-scope` | Testing Scope (6 mục) → tab `Testing Scope` |
| `skills/uxt-testcase` | Test case → tab `Testcases` |
| `skills/uxt-execute` | So demo với Figma, ảnh khoanh, subtask Bug |
| `skills/uxt-recheck` | Dev đã sửa: test lại một lượt, không đọc bug cũ, lệch còn thấy thì tạo bug mới |
| `skills/uxt-report` | Báo cáo cuối |
| `scripts/annotate.mjs` | Ghép + khoanh ảnh design / demo |
| `scripts/demo-measure.mjs` | Đo trang demo bằng Chrome riêng: section, style, ảnh cả trang (Antigravity) |
| `scripts/figma-fetch.mjs` | Lấy Figma qua REST (gọi gộp, cache, xử lý 429) |
| `scripts/compare-texts.mjs` | So Figma vs demo: typography, căn lề, số dòng / chữ bị cắt, spacing giữa các phần tử, icon; gộp lỗi cùng loại, chính tả, lệch toàn trang |
| `tests/` | Test script đo demo: `node --test 'tests/*.test.mjs'` |
| `docs/spec.md` | Spec |

State và ảnh mỗi lần chạy nằm ở `.ui-ux-tester/<TASK_ID>/` trong thư mục đang làm việc.
