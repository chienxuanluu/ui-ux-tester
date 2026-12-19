# UI/UX Tester Kit

Plugin Claude Code: một lệnh test UI/UX một ClickUp task từ đầu đến cuối.

```
/ui-ux-tester <task-id | link> [scope | testcase | execute | report]
```

Đọc task → sinh **Testing Scope** → sinh **Test case** (Google Sheet, share link, gắn vào task) → so **demo với Figma** → tạo **subtask Bug** có ảnh khoanh → **báo cáo** những gì còn thiếu.

## Cài đặt

```bash
claude plugin marketplace add chienxuanluu/ui-ux-tester
```

```bash
claude plugin install ui-ux-tester@ui-ux-tester
```

## Cần có

- Connector: **ClickUp**, **Google Drive**, **Google Sheets**, **Figma**; trình duyệt **Claude in Chrome**.
- `node` và Google Chrome (script ghép ảnh dùng Chrome headless; đặt `CHROME_PATH` nếu Chrome ở chỗ khác).
- Tuỳ chọn: [context-mode](https://github.com/mksglu/context-mode) (cần Node ≥ 24.15) để giảm token; graphify khi test project có source code.

## Trước khi chạy (làm tay)

1. Clone file Figma ra space riêng (owner).
2. Gắn link **Figma selection** (có `node-id`) và link demo vào ClickUp task.

## Cấu trúc

| Đường dẫn | Vai trò |
|---|---|
| `commands/ui-ux-tester.md` | Lệnh điều phối, chọn giai đoạn, hỏi effort |
| `skills/uxt-preflight` | Kiểm tra connector, đọc task, state |
| `skills/uxt-testing-scope` | Testing Scope (6 mục) → tab `Testing Scope` |
| `skills/uxt-testcase` | Test case → tab `Testcases` |
| `skills/uxt-execute` | So demo với Figma, ảnh khoanh, subtask Bug |
| `skills/uxt-report` | Báo cáo cuối |
| `scripts/annotate.mjs` | Ghép + khoanh ảnh design / demo |
| `docs/spec.md` | Spec |

State và ảnh mỗi lần chạy nằm ở `.ui-ux-tester/<TASK_ID>/` trong thư mục đang làm việc.
