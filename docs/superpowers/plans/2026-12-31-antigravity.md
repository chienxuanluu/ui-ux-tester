# Hỗ trợ Antigravity — kế hoạch triển khai

> Thực hiện ngay trong phiên (superpowers:executing-plans), từng task theo thứ tự.

**Goal:** `/ui-ux-tester` chạy đủ các giai đoạn trên Antigravity App / CLI / IDE, không đổi cách chạy trên Claude Code.

**Architecture:** một bộ skill chung; việc đo demo trên Antigravity do `scripts/demo-measure.mjs` làm (Chrome headless qua CDP pipe), dùng lại nguyên `collect-styles.js`.

**Spec:** [2026-12-31-antigravity-design.md](../specs/2026-12-31-antigravity-design.md)

## Global Constraints

- Node thuần, không thư viện; không mở cổng mạng; không dùng profile Chrome thật.
- `compare-texts.mjs` và `collect-styles.js` không đổi.
- Không in token; không dùng `agy mcp list`.
- Mã thoát: 0 xong · 2 tham số · 3 không có Chrome · 4 cần đăng nhập · 5 không thấy selector · 6 trang lỗi (HTTP ≥ 400, không tải được).

## Review Focus

1. Trang bật `alert()` khi tải → script không treo.
2. Trang 404 / lỗi mạng → báo lỗi, không đo trang lỗi như trang thật.
3. Selector chứa dấu nháy, `$` → vẫn thay đúng vào `collect-styles.js`.
4. Desktop và mobile chạy cùng `RUN` → không ghi đè nhau (tên file có `FW`).
5. Cookie phiên sau `login` → lần chạy sau vẫn còn đăng nhập.

## Task 1: `scripts/demo-measure.mjs`

**Files:** tạo `scripts/lib/chrome.mjs`, `scripts/demo-measure.mjs`, `tests/demo-measure.test.mjs`; sửa `scripts/annotate.mjs` (dùng chung `findChrome`).

**Interfaces:** `findChrome(): string | null`; `openPage({ url, width, headless }): Promise<Page>`; CLI `outline | collect | shot | login` như spec. Đầu ra `collect`: `RUN/styles-<FW>-<slug>.json`, `RUN/shots/demo-<FW>.png`, stdout JSON `{ image, sections, failed }`.

- [ ] Viết test (server HTTP local + trang mẫu) cho: outline, định dạng collect, `innerWidth`, ảnh lazy, selector sai (5), tường mật khẩu (4), 404 (6), `alert()`, selector có nháy, hai độ rộng, login giữ cookie phiên, đầu ra chạy được với `compare-texts.mjs`.
- [ ] Chạy `node --test tests/` → FAIL vì chưa có script.
- [ ] Viết script → PASS.

## Task 2: lệnh chính thành skill

**Files:** `commands/ui-ux-tester.md` → `skills/ui-ux-tester/SKILL.md`.

- [ ] `git mv`, thêm `name`, sửa link, thêm câu về `$ARGUMENTS`.
- [ ] `agy plugin validate` không lỗi, 7 skill; cài vào HOME tạm thấy `ui-ux-tester`.

## Task 3: bảng tool, preflight, execute, recheck, scope, report

- [ ] Sửa theo spec mục 3–4; `grep -rn "agy mcp" skills` rỗng.
- [ ] Nhánh Claude Code trong execute giữ nguyên nội dung.

## Task 4: tài liệu

- [ ] README, `AGENTS.md`, `CLAUDE.md` (đường dẫn `commands/`), `docs/spec.md`.

## Task 5: kiểm chứng

- [ ] Toàn bộ test; `claude plugin validate`; `/ui-ux-tester help` trên cả hai nền tảng.
- [ ] Chạy script trên trang thật và so với Claude in Chrome (hỏi user trước).
- [ ] Một task thật trên Antigravity (user chọn task).
