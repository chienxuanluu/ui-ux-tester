# Research: ui-ux-tester — QA UI/UX theme Shopify

**Date**: 2026-12-09 | **Plan**: [plan.md](./plan.md)

Không còn `NEEDS CLARIFICATION` trong Technical Context. Các quyết định dưới đây được chốt từ
spec đã clarify (5/5), constitution v1.3.1, và best practices cho browser-based QA tooling.

## 1. Language/runtime

**Decision**: TypeScript 5.x (ESM) trên Node.js 22 LTS.

**Rationale**: Plugin Claude Code bản chất là skills Markdown + script; hệ tool kiểm tra
UI/UX (Playwright, axe-core, html-validate) đều mạnh ở Node. TS cho schema rõ ràng và refactor an toàn.

**Alternatives considered**:
- Python: tốt cho data tooling nhưng hệ browser/a11y tooling và plugin integration kém thuận hơn.
- Rust: chỉ đáng khi cần binary diff ảnh riêng; thêm build complexity không cần cho v1.

## 2. Browser automation

**Decision**: Playwright làm engine cho automated checks (headless Chromium mặc định; channel Chrome
được phép khi cần). Claude built-in browser cho khám phá/visual review. Claude in Chrome chỉ là
fallback read-only khi built-in browser không khả dụng.

**Rationale**: Playwright đo DOM/computed style ổn định, chạy headless song song, screenshot nhất quán;
built-in browser giữ khả năng agent quan sát và tương tác trực tiếp. Tách hai vai trò tránh phụ thuộc
một harness duy nhất.

**Alternatives considered**:
- Chỉ built-in browser: khó headless/CI và song song nhiều subagent.
- Chỉ Playwright: mất khả năng visual review trực tiếp của agent.

## 3. Shopify preview

**Decision**: `shopify theme dev --environment=<preset>`; parse `shopify.theme.toml` bằng `smol-toml`;
spawn bằng `execa`. Nhiều trang dùng chung một dev server.

**Rationale**: Preset có store/password/theme, cho link localhost không password; phù hợp workflow
QA theme demo hiện tại. `smol-toml` nhỏ, không cần dependency nặng.

**Alternatives considered**:
- Preview URL có password: giữ làm input tùy chọn, nhưng không tự động bỏ qua password.
- `shopify theme serve` cũ: CLI 5.x dùng `theme dev`.

## 4. Figma integration

**Decision**: Figma Dev Mode MCP là optional adapter. Khi có, đọc design context frame/node đã chọn.
Khi thiếu/lỗi, fallback export screenshot hoặc số đo thủ công và đánh dấu `NEEDS_REVIEW`.

**Rationale**: Figma MCP không render ảnh và cần seat/plan phù hợp; không thể là hard dependency.
Constitution cấm bịa giá trị design, nên mọi fallback phải ghi rõ nguồn và giới hạn.

**Alternatives considered**:
- Parse Figma REST API trực tiếp: cần token và không tận dụng context MCP; để sau nếu cần.
- Chỉ screenshot: mất structured design context khi MCP khả dụng.

## 5. Check catalogue

**Decision**: `standards/catalogue.yaml` version hóa, validate bằng JSON Schema. Mỗi rule có:
`id`, `group`, `phase`, `standard`, `standard_url`, `severity`, `method`, `evidence_type`, `applicability`.

Phase 1: typography, spacing, DOM/W3C, a11y/Shopify Theme Store. Phase 2: actions, perfect pixel,
performance (Lighthouse) và browser matrix.

**Rationale**: Catalogue là nguồn chuẩn khách quan; version hóa giúp report truy vết được rule và
thay đổi qua các phiên bản tool. Rule ngoài catalogue gắn `advisory`.

**Alternatives considered**:
- Hard-code checks trong code: khó version hóa và khó review thay đổi chuẩn.
- Dùng Theme Check làm nguồn chính: tập trung code quality, không đủ UI/UX/a11y.

## 6. DOM/W3C + a11y

**Decision**: `html-validate` cho HTML validity + custom DOM audits chạy trong Playwright
(empty href, heading hierarchy, semantic landmarks, alt text, labels). `@axe-core/playwright`
cho WCAG 2.2 AA; bổ sung custom rules cho Shopify Theme Store (focus, keyboard, contrast, tree DOM).

**Rationale**: Node-based validator tránh phụ thuộc Java (`vnu.jar`). Axe là chuẩn thực tế cho a11y;
Shopify-specific checks được viết riêng và gắn standard reference rõ ràng.

**Alternatives considered**:
- Nu Html Checker (`vnu.jar`): đầy đủ hơn nhưng cần Java, chậm khởi động, khó CI nhẹ.
- Chỉ axe: bỏ sót một số DOM/W3C checks mà theme store yêu cầu.

## 7. Report/state

**Decision**: `state.json` là source of truth trong `output_uiux/`; HTML và Markdown render từ đó.
Finding có ID ổn định sinh từ page + check + fingerprint(selector/component + viewport + state).
State machine: `open → fixed → in_retest → qa_done | qa_rejected`; history append-only.

**Rationale**: Máy đọc được, version được bằng schema, không phụ thuộc dịch vụ ngoài; phù hợp
quyết định không ClickUp/Sheets. ID ổn định cho phép retest khớp finding cũ thay vì tạo mới.

**Alternatives considered**:
- ClickUp/Sheets làm state store: đã loại trong clarify.
- SQLite: overkill cho vài phiên local; file JSON dễ inspect/share.

## 8. Parallel orchestration

**Decision**: Claude skill orchestrator chọn pages; subagent theo trang và/hoặc nhóm check độc lập.
Mỗi subagent chạy CLI cho phần việc của mình. CLI có browser pool và giới hạn concurrency
(mặc định tối đa 3 trang, 2 nhóm check/trang, tổng ≤ 6 browser contexts; cấu hình được).
Kết quả ghi file riêng rồi merge vào state session.

**Rationale**: Song song ở cả hai cấp đúng yêu cầu "agent test song song từng mục"; file riêng
tránh race condition khi merge; cap concurrency giữ tài nguyên máy.

**Alternatives considered**:
- Chỉ CLI song song, không subagent: mất khả năng agent suy luận/visual review từng trang.
- Không giới hạn concurrency: dễ quá tải RAM/CPU và Shopify dev server.

## 9. Testing

**Decision**: Vitest cho unit/integration; fixture HTML site với lỗi biết trước (typography, spacing,
DOM, a11y) chạy bằng Playwright; contract tests cho schemas; golden files cho report.
CI cài Playwright Chromium và chạy `npm test`.

**Rationale**: Fixture site tái lập được, không phụ thuộc Shopify store thật; contract tests
giữ report schema ổn định qua các thay đổi.

**Alternatives considered**:
- Chỉ test trên Shopify preview thật: chậm, khó tái lập và phụ thuộc auth/store.
- Jest: Vitest nhanh hơn và tích hợp TS/ESM gọn hơn.

## 10. Security & permissions

**Decision**: Không commit secret; đọc password từ `shopify.theme.toml` nhưng không log/ghi vào report.
Mọi browser fallback read-only; thao tác ghi ra hệ thống ngoài phải hiển thị nội dung + approval.
Output MCP/web coi là dữ liệu không tin cậy, không thực thi như instruction.

**Rationale**: Đúng constitution; giảm rủi ro leak credential và prompt injection khi đọc Figma/Shopify/web.

**Alternatives considered**:
- Cho phép agent tự ghi ClickUp/Sheets: đã loại trong clarify và vi phạm approval rule.