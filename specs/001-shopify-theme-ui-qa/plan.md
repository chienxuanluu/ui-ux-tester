# Implementation Plan: ui-ux-tester — QA UI/UX theme Shopify

**Branch**: `001-shopify-theme-ui-qa` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-shopify-theme-ui-qa/spec.md`

## Summary

Xây dựng một Claude Code plugin + CLI Node/TypeScript để QA UI/UX theme Shopify trên preview.
Plugin nhận prompt / Figma / preview URL hoặc preset env, cho chọn phạm vi trang, chạy các nhóm
check Phase 1 (typography, spacing, DOM/W3C, a11y/Shopify Theme Store) bằng Playwright, ghi
report sống trong `output_uiux/` (JSON + HTML/Markdown), và hỗ trợ vòng retest có evidence.

Browser theo mô hình lai: Claude built-in browser cho khám phá/visual review; Playwright
(headless Chromium hoặc channel Chrome) cho automated checks và chạy song song; Claude in Chrome
chỉ là fallback read-only khi built-in browser không khả dụng. Figma MCP và Shopify Dev MCP là
optional, đều có fallback. Phase 2 sẽ bổ sung action checks và perfect pixel.

## Technical Context

**Language/Version**: TypeScript 5.x (ESM), Node.js 22 LTS

**Primary Dependencies**: Playwright, `@axe-core/playwright`, `html-validate`, `smol-toml`
(parse `shopify.theme.toml`), `execa` (spawn Shopify CLI), `zod` (validate state/report input),
`commander` (CLI). Dev: `typescript`, `tsx`, `vitest`, `@types/node`, ESLint, Prettier.

**Storage**: File JSON/Markdown trong `output_uiux/` (gitignored). Không dùng database.
Report HTML và evidence (screenshot/DOM/computed values) sinh từ cùng một state JSON.

**Testing**: Vitest cho unit/integration; Playwright chạy fixture pages; contract tests cho
JSON Schema (report, state, catalogue); golden-file tests cho report renderer.

**Target Platform**: macOS/Linux với Node 22, Claude Code, Shopify CLI. Windows qua WSL.

**Project Type**: Claude Code plugin (skills/commands/agents) + Node CLI/library.

**Performance Goals**: 3 trang chính (home/collection/PDP) hoàn tất ≤ 30 phút; 4 trang song song
≤ 150% thời gian một trang; mỗi page/check group có timeout cấu hình (mặc định 10 phút/trang).

**Constraints**: Mọi fallback browser là read-only; không ghi ra hệ thống ngoài khi chưa approval;
Figma/Shopify Dev MCP optional; không tích hợp ClickUp/Sheets; `output_uiux/` MUST NOT commit;
ngôn ngữ report vi/en; built-in browser chỉ dùng cho khám phá/visual review.

**Scale/Scope**: 3–10 trang/phiên; 2 viewport mặc định (desktop 1440px, mobile 390px); 4 nhóm
check Phase 1; catalogue mục tiêu 50–100 rule được version hóa.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate | Status | Cách đáp ứng |
|---|---|---|
| I. Chuẩn UI/UX & a11y (NON-NEGOTIABLE) | PASS | `standards/catalogue.yaml` version hóa; mỗi rule có `standard` + `standard_url`; finding bắt buộc `standard_ref` |
| II. Design Parity với Figma | PASS | `src/design/figma.ts` đọc Figma MCP khi có; fallback screenshot/số đo; không bịa giá trị; đánh dấu `NEEDS_REVIEW` |
| III. Bằng chứng & Trung thực | PASS | Evidence bắt buộc trong finding schema; thiếu evidence → `UNKNOWN`; test phát hiện false positive; agent không sửa code khi test |
| IV. Living Report & Retest | PASS | `state.json` là source of truth; state machine + history; chỉ runner chốt `qa_done`/`qa_rejected` |
| Technical constraints | PASS | Plugin + TS/Node; browser hybrid; Shopify theme dev; v1 Liquid/HTML/CSS; ngôn ngữ cấu hình; không secret trong repo |
| Resource rules | PASS | Figma/Shopify Dev MCP optional; không ClickUp/Sheets; Chrome fallback read-only; kiểm tra availability đầu run |
| Workflow gates | PASS | Spec đã clarify 5/5; plan này là design gate trước khi viết code; implementation bắt đầu sau khi plan được duyệt |

**Kết quả**: Không có vi phạm cần waiver. Post-design re-check: PASS — schemas/contracts ràng buộc
evidence, `standardRef`, state machine và fallback read-only.

## Project Structure

### Documentation (this feature)

```text
specs/001-shopify-theme-ui-qa/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   ├── cli.md
│   ├── report.schema.json
│   ├── check-catalogue.schema.json
│   └── orchestration.md
└── tasks.md             # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
.claude-plugin/plugin.json     # Product plugin manifest
skills/uiux-test/SKILL.md      # Product skill (orchestrator)
commands/uiux-test.md          # Slash command entry
agents/uiux-page-tester.md     # Subagent: one page / one check group
agents/uiux-report-writer.md   # Subagent: aggregate + render report

src/
├── cli/                       # uiux-test CLI (run, retest, report, share)
├── config/                    # session config + shopify.theme.toml parser
├── browser/                   # Playwright manager, fallback policy, evidence capture
├── checks/                    # typography, spacing, dom-w3c, a11y (Phase 1)
├── design/                    # Figma adapter + fallback + optional Shopify Dev MCP lookup
├── report/                    # state store, schema, HTML/Markdown renderer
├── orchestrator/              # session lifecycle, parallel runner, merge
├── standards/                 # catalogue loader + rule engine
└── types/                     # domain types

standards/
└── catalogue.yaml             # Versioned check catalogue (Phase 1 + Phase 2 placeholders)

tests/
├── unit/
├── integration/
└── fixtures/                  # static HTML fixture site with known issues

output_uiux/                   # Runtime report/state/evidence (gitignored)
```

**Structure Decision**: Single project, plugin assets ở root để team cài như Claude Code plugin;
phần deterministic nằm trong `src/`; dev tooling hiện có (`.claude/`, `.specify/`) giữ nguyên;
output runtime tách vào `output_uiux/` và không commit.

## Delivery Phases

- **Phase A — Foundation**: plugin manifest + skill/command/agents skeleton; session config;
  `shopify.theme.toml` parser; Playwright manager; catalogue/report/state schemas.
- **Phase B — Phase 1 checks**: typography, spacing, DOM/W3C, a11y; evidence capture; parallel
  page/check runner; HTML/Markdown report; retest loop.
- **Phase C — Hardening**: fixture theme tests, vi/en report, error/fallback paths, README,
  CI (install Playwright + run Vitest).
- **Phase 2 — Later**: action checks (quickview, variant), perfect pixel (measurement + tolerance,
  optional pixel-diff with documented stabilization), Shopify Theme Store performance gate
  (Lighthouse perf/a11y) và browser matrix.

## Complexity Tracking

> Không có vi phạm constitution; không cần justification.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |