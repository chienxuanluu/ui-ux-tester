# Design — Session Output Quality Fixes (dedupe, spelling FP, severity calibration)

## Intent & Why

Audit 10 sessions ở Monarc (`output_uiux/sessions/`, v0 → latest) cho thấy report
bị 3 lỗi chất lượng dữ liệu khiến dev khó tin và vòng retest nhiễu:

1. **Duplicate page entries** → findings nhân đôi (231 findings thực chất ~115 unique).
2. **Spelling false positives** trên từ ghép gạch nối ("TWO-WEEK", "all-terrain").
3. **Severity miscalibrated**: 212/231 findings là major, kể cả delta letterSpacing 0.8px.

## Goals

- Mỗi (page, viewport) xuất hiện đúng 1 lần trong `state.session.pages`.
- Spelling chỉ flag từ thật sự sai ("Colection"), không flag "all-terrain"/"TWO-WEEK".
- Delta ≤1px (font/letter-spacing/padding) hoặc ≤2px (margin/gap) → `minor`; trên ngưỡng → `major`.

## Non-goals

- Pixel-diff tuyệt đối (phase sau).
- Thay đổi luồng retest / state machine.

## Root Causes (đã xác minh)

- `src/cli/commands/run.ts:105-110`: tasks build theo page-path × viewport; các path
  khác nhau (`/` vs `/home`) map về cùng pageId `home` → 2 task trùng. Sau đó
  `addPageResult` (`src/orchestrator/session.ts:51`) `push` thay vì upsert.
- `src/checks/spelling.ts:118`: regex `[\p{L}][\p{L}'-]{2,}` giữ nguyên cả từ ghép
  làm 1 token; nspell không biết "all-terrain" → flag sai. `rolltop`, `cinchgear`
  thiếu trong `ALLOW` (L23).
- Severity hiện gán cứng `major` cho mọi perfect-pixel mismatch.

## Approaches

| Vấn đề | Cách chọn | Cách bỏ | Lý do bỏ |
|---|---|---|---|
| Duplicate | Dedupe task theo (pageId, url, viewport) khi build + upsert trong `addPageResult` | Chỉ dedupe lúc render report | Che triệu chứng; state vẫn bẩn cho retest |
| Spelling FP | Split token theo `-`, check từng phần; thêm `rolltop`, `cinchgear` vào ALLOW | Allow-pattern `WORD-WORD` chung | Giấu typo thật dạng "Colection-sale" |
| Severity | Ngưỡng delta tuyệt đối: ≤1px typography/padding, ≤2px margin/gap → minor | Dynamic theo ngữ cảnh section | Phức tạp, chưa có nhu cầu |

## Design

1. **Task dedupe** (run.ts): khi push task, skip nếu `pageId+url+viewport.name` đã có.
2. **Upsert page** (session.ts `addPageResult`): tìm entry theo `(id, viewport.name)`,
   replace nếu có (kèm cảnh báo log khi replace), push nếu chưa có.
3. **Spelling** (spelling.ts): tách token thành phần theo `-`, check từng phần ≥3 ký tự;
   giữ skip ALL-CAPS; thêm từ mới vào ALLOW. ID finding giữ schema hiện tại
   (`F-<page>-typography.spelling-<hash>`) — hash dựa trên word nên ID ổn định giữa các run.
4. **Severity** (design parity / perfect-pixel): helper `severityForDelta(property, delta)`:
   - `font-size`/`letter-spacing`/`line-height`/`padding*`: |delta| ≤ 1px → minor
   - `margin*`/`gap`/section spacing: |delta| ≤ 2px → minor
   - còn lại hoặc vượt ngưỡng → major (giữ nguyên)
   - Các nhóm khác (a11y, dom-w3c, spelling) không đổi.

## Verification

- Unit test: dedupe tasks với input `['/', '/home']`; upsert idempotent; spelling
  pass "all-terrain"/"TWO-WEEK"/"rolltop", fail "Colection"; severity mapping bảng.
- Regression: chạy lại check trên Monarc home — findings unique, không còn FP spelling.
