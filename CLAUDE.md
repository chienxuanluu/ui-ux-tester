# CLAUDE.md — ui-ux-tester

## Dự án là gì

Plugin/toolkit chạy trong Claude Code cho team QA UI/UX theme Shopify. Thay quy trình thủ công Figma → preview → ghi lỗi → chờ dev fix → retest bằng một pipeline có subagent chạy song song.

- Vai trò: Tester / UI-UX QA / UI-UX Validator.
- Input: prompt | design (Figma) | preview URL hoặc preset env (`shopify.theme.toml`).
- Kiểm tra: typo (heading/body/button), spacing (padding/margin/gap), action (quickview, change variant...), DOM/W3C, a11y + chuẩn Shopify theme store, perfect pixel.
- Output: báo cáo bug dạng checklist có trạng thái (open → dev fix → retest → QA done/reject) và link chia sẻ cho dev.
- Phạm vi v1: Liquid / HTML / CSS, chạy trên Shopify theme preview.

Tài liệu yêu cầu gốc: `mo_ta_chung.md` — đọc trước khi bắt tay làm bất kỳ feature nào.

## Nguyên tắc làm việc

- Trao đổi với Chien bằng tiếng Việt; artifact gửi dev (bug report, ClickUp comment) bằng tiếng Anh.
- Browser: mô hình lai — built-in browser (`mcp__Claude_Browser__*`) cho khám phá/visual review/tương tác; Playwright/headless Chromium (hoặc channel Chrome) cho check tự động và chạy song song. Nếu built-in browser không khả dụng, được dùng Claude in Chrome (`mcp__claude-in-chrome__*`) làm fallback read-only.
- Preview theme: `shopify theme dev --environment=<preset>` — preset đọc store/password/theme từ `shopify.theme.toml`, cho link localhost không password. Nhiều trang test song song dùng chung một dev server.
- Repo: `github.com/chienxuanluu/ui-ux-tester`. Commit mọi file cần cho team (`.claude/`, `.specify/`, `specs/`, graph outputs); `output_uiux/` (report/state sinh ra) không commit — nằm trong `.gitignore`. Chỉ ignore thêm dependencies/build artifacts nặng.
- Không sửa repo `moxie-claude-toolkit` (read-only).

## Quy trình bắt buộc (Superpowers + Spec Kit)

1. **Brainstorm & chốt design doc** (superpowers:brainstorming). Chưa có design doc được duyệt thì chưa viết code sản phẩm.
2. **Spec Kit** — tạo artifact trước khi code:
   - `/speckit-constitution` → `.specify/memory/constitution.md`
   - `/speckit-specify` → `specs/<feature>/spec.md`
   - `/speckit-clarify` (khi spec còn mơ hồ)
   - `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze` (khi cần) → `/speckit-implement`
3. **Thực thi** bằng superpowers: TDD, subagent-driven-development, verification-before-completion.

## Toolchain trong repo

- **Spec Kit** (`.specify/`, `.claude/skills/speckit-*`): spec-driven development, CLI `specify` v1.3.3. Templates trong `.specify/templates/`, hiến pháp dự án trong `.specify/memory/constitution.md`.
- **Graphify** (`.claude/skills/graphify/`, section `# graphify` trong `.claude/CLAUDE.md`, hooks trong `.claude/settings.json`): khi `graphify-out/graph.json` tồn tại, câu hỏi về codebase phải query graph trước; sau thay đổi code đáng kể chạy `/graphify --update`. Build lần đầu: `/graphify .`.
- **Superpowers** (`superpowers@superpowers-marketplace`, bật trong `.claude/settings.json`): bộ process skills. Máy mới cần cài plugin và trust folder để settings có hiệu lực.

## Ràng buộc kỹ thuật đã biết

- Figma MCP (Dev Mode) chỉ trả design context của frame đang chọn, không render ảnh, và cần seat/plan phù hợp. Perfect pixel phải có fallback: export screenshot từ Figma hoặc so số đo với tolerance.
- Pixel diff thô rất nhiễu (font smoothing, DPR, animation, lazy-load) → v1 ưu tiên so computed style / bounding box / spacing + ảnh side-by-side; pixel-diff tuyệt đối để phase sau.
- Bug report phải máy đọc được (JSON/Markdown có ID ổn định) để vòng retest cập nhật được trạng thái từng bug.

## Stack

- Đề xuất v1: TypeScript/MJS + Node (Claude Code skills Markdown + scripts Node). Chốt chính thức trong design doc.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
