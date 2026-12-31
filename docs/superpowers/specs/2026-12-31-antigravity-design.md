# Thiết kế: chạy ui-ux-tester trên Antigravity

Trạng thái: đã duyệt 2026-12-31 · Nhánh: `feat/antigravity-support`

## Mục tiêu

`/ui-ux-tester <task>` chạy đủ 5 giai đoạn (và `recheck`) trên Antigravity App, CLI (`agy`) và IDE, dùng chung một bộ skill với Claude Code.

**Không làm:** đổi cách đo trên Claude Code; bộ skill riêng cho Antigravity; đăng lên Antigravity Marketplace; đổi quy ước bug / Sheet.

**Coi là hỏng nếu:** quy trình trên Claude Code chạy khác trước, hoặc agent trên Antigravity tự đo bằng mắt thay cho số liệu từ script.

## Các hướng đã xét

| Hướng | Được | Mất |
|---|---|---|
| A. Vá tối thiểu, đo qua `/browser` | Ít việc nhất | App không chạy JS tuỳ ý nên không đo được; CLI/IDE phụ thuộc Gemini Flash |
| **B. Vá + script đo riêng (đã chọn)** | Chạy cả App, CLI, IDE; số liệu do script đo | Thêm một script phải bảo trì |
| C. Tách bản riêng | Tự do tuỳ biến | Mọi thay đổi phải làm hai lần |

## 1. Lệnh chính thành skill

Chuyển `commands/ui-ux-tester.md` → `skills/ui-ux-tester/SKILL.md`, xoá `commands/`. Antigravity không nạp `commands/`; Claude Code nạp được skill và vẫn gọi bằng `/ui-ux-tester`.

- Thêm `name: ui-ux-tester`; giữ `description`, `argument-hint`.
- Sửa link tương đối tới `../uxt-preflight/references/platform-tools.md`.
- Chưa rõ Antigravity có thay `$ARGUMENTS` không → thêm câu: thấy nguyên chữ `$ARGUMENTS` thì lấy tham số từ tin nhắn của user. Áp dụng cả cho `uxt-preflight` và `uxt-report`.

## 2. Script đo demo: `scripts/demo-measure.mjs`

Node thuần, không thư viện. Mở Chrome headless và điều khiển qua `--remote-debugging-pipe` (không mở cổng mạng).

| Lệnh | Việc | Đầu ra |
|---|---|---|
| `outline --url U --width FW --out RUN` | Liệt kê các section ứng viên | `RUN/outline-<FW>.json`: selector, rect, heading đầu tiên |
| `collect --url U --width FW --sections F --out RUN` | Đo từng section, chụp cả trang | `RUN/styles-<FW>-<slug>.json`, `RUN/shots/demo-<FW>.png` |
| `shot --url U --width FW [--click S] [--hover S] --out F` | Chụp trạng thái (tab, accordion, hover) | Một ảnh PNG |
| `login --url U` | Mở Chrome **có giao diện** để user tự nhập mật khẩu | Phiên đăng nhập lưu trong profile riêng |

`F` (sections) là JSON agent viết sau khi đọc `outline`: `[{ "slug": "<slug Figma>", "selector": "..." }]`. Agent chỉ ghép section với Figma; mọi con số do script đo.

- **Một nguồn đo duy nhất:** script đọc `references/collect-styles.js`, thay `ROOT` và `LIMIT` rồi chạy trong trang. Kết quả cùng định dạng, `compare-texts.mjs` không phải sửa.
- **Ảnh cả trang, DPR 1:** toạ độ trong ảnh = toạ độ trang, nên `annotate.mjs` dùng `refWidth = FW` như với `_frame.png`, không phải trừ `scrollY`. Trang cao hơn 16.000px → chụp theo từng section và ghi góc section vào JSON.
- **Trước khi đo:** kiểm `innerWidth === FW`, cuộn hết trang để tải ảnh lazy, chờ font và ảnh, rồi về đầu trang.
- **Profile Chrome** đặt ở `~/.ui-ux-tester/chrome-profile`, ngoài repo vì chứa cookie. Không dùng profile Chrome thật của user.
- **Mã thoát:** 0 xong · 2 sai tham số · 3 không có Chrome · 4 trang cần đăng nhập / mật khẩu · 5 không thấy selector (vẫn đo các section còn lại, liệt kê section lỗi) · 6 trang lỗi (HTTP ≥ 400, không tải được).

Gặp mã 4: agent dừng, nhờ user nhập trong cửa sổ do `login` mở, rồi chạy lại. Agent không nhập hộ.

## 3. Bảng tool và preflight

`platform-tools.md`, cột Antigravity:

| Việc | Mới |
|---|---|
| Hỏi user | `ask_question` nếu có trong danh sách tool, không thì hỏi trong chat |
| Preflight, report | `invoke_subagent` loại `self`; không được thì chạy trong phiên |
| Drive, Sheets | plugin `gdrive`, `gsheets` (lệnh CLI, theo skill đi kèm plugin đó) |
| ClickUp | plugin `clickup` |
| Demo | `demo-measure.mjs`; trình duyệt sẵn có chỉ để xem bằng mắt |

- **Bỏ `agy mcp list`** ở mọi nơi: lệnh này in cả API key trong tham số. Thay bằng danh sách tool đang có và `agy plugin list`.
- Kiểm Drive / Sheets bằng `gdrive auth status`, `gsheets auth status`, không coi thiếu MCP là thiếu connector.
- Skill `gdrive` / `gsheets` yêu cầu user nói rõ mới được tạo link công khai → trên Antigravity, hỏi user một lần trước khi bật "ai có link đều xem".
- Copy tab mẫu: `gsheets mutate copy-sheet`; định dạng gộp: `gsheets mutate raw-batch`.

## 4. Skill execute và recheck

Mục 2 của `uxt-execute` chia hai nhánh: Claude Code giữ nguyên; Antigravity chạy `outline` → ghép section → `collect`. Mục 0 (xin phép), 3a, 5, 6, 7 không đổi. `uxt-recheck` dùng lại execute, chỉ đổi thư mục `--out`.

## 5. Tài liệu

- README: cài bằng `agy plugin install https://github.com/chienxuanluu/ui-ux-tester` (cài từ thư mục local chép cả `.ui-ux-tester/`), các plugin cần có, cách cập nhật.
- `AGENTS.md`: thay bản đổi tên sang Codex (trỏ tới `.Codex-plugin/` không tồn tại) bằng vài dòng trung lập trỏ về `CLAUDE.md`.
- `docs/spec.md`: cập nhật bảng công cụ và cấu trúc.
- Số phiên bản không đổi ở nhánh này; tăng khi tạo nhánh release.

## 6. Kiểm chứng

1. `node --test` với một trang HTML mẫu: định dạng đầu ra, viewport, ảnh lazy, selector sai, trang có mật khẩu.
2. Chạy `compare-texts.mjs` trên kết quả script để chắc định dạng khớp.
3. So số liệu script với Claude in Chrome trên cùng một trang demo (hỏi trước khi mở trình duyệt).
4. `agy plugin validate` không có lỗi; cài thử vào HOME tạm thấy đủ 7 skill.
5. Trên Claude Code, `/ui-ux-tester help` in đúng như cũ.
6. Chạy một task thật trên Antigravity, gồm upload ảnh ClickUp và share Sheet. **Cần user chọn task**, vì bước này ghi lên ClickUp và Google.

## Rủi ro còn lại

- Trang demo chặn Chrome headless hoặc hiện CAPTCHA: báo user, không tìm cách vượt.
- Upload ảnh vào ClickUp từ Antigravity chưa kiểm chứng; lỗi thì theo quy tắc hỏi user sẵn có ở execute mục 5.
- Chọn section vẫn do model của phiên quyết định; dùng model mạnh, không dùng Flash.
