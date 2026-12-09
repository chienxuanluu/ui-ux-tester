# Data Model: ui-ux-tester — QA UI/UX theme Shopify

**Date**: 2026-12-09 | **Plan**: [plan.md](./plan.md) | **Contract**: [report.schema.json](./contracts/report.schema.json)

Nguồn lưu: `output_uiux/sessions/<sessionId>/`. Tất cả file sinh ra, không commit.

## Entities

### Session
Một lần QA end-to-end.

| Field | Type | Notes |
|---|---|---|
| id | string | UUID hoặc `<date>-<slug>` |
| createdAt / updatedAt | ISO datetime | |
| language | `vi` \| `en` | Mặc định `en` cho artifact gửi dev |
| designSource | object | `{ kind: figma\|screenshot\|manual\|none, ref?, fallbackUsed }` |
| previewSource | object | `{ kind: url\|environment, url?, environment?, localUrl? }` |
| environment | object | Store/theme/preset metadata, không chứa password |
| pages | Page[] | Phạm vi đã chọn |
| concurrency | object | `{ maxPages, maxGroupsPerPage, maxContexts }` |
| status | enum | `created → running → completed → failed` |
| tools | object | Version Node/Playwright/Shopify CLI/Figma MCP availability |

### Page
Một trang + viewport + state được kiểm tra.

| Field | Type | Notes |
|---|---|---|
| id | string | Slug ổn định, ví dụ `home`, `collection-mens`, `pdp-123` |
| url | string | URL thực tế đã load |
| viewport | object | `{ width, height, dpr, name: desktop\|mobile\|custom }` |
| state | object | Variant, locale, cart/modal state nếu có |
| status | enum | `pending → running → completed → failed` |
| startedAt / completedAt | ISO datetime | |
| checkResults | CheckResult[] | |

### CheckDefinition (catalogue)
Rule trong `standards/catalogue.yaml`.

| Field | Type | Notes |
|---|---|---|
| id | string | Unique, ví dụ `typography.body-size` |
| group | enum | `typography` \| `spacing` \| `dom-w3c` \| `a11y` \| `actions` \| `perfect-pixel` |
| phase | enum | `1` \| `2` |
| title | string | |
| standard | string | W3C / WCAG 2.2 AA / Shopify Theme Store |
| standard_url | string | Nguồn tham chiếu |
| severity | enum | `blocker` \| `major` \| `minor` |
| method | enum | `computed-style` \| `bounding-box` \| `html-validate` \| `axe` \| `interaction` \| `screenshot-diff` \| `manual` |
| evidence_type | string[] | `screenshot`, `dom`, `computed`, `axe`, `manual` |
| applicability | object | Selector/scope/viewport điều kiện áp dụng |
| advisory | boolean | Ngoài catalogue thì phải `true` |

### CheckResult
Kết quả chạy một rule trên một page.

| Field | Type | Notes |
|---|---|---|
| id | string | |
| checkId | string | FK → CheckDefinition |
| pageId | string | FK → Page |
| status | enum | `pass` \| `fail` \| `unknown` \| `not_run` |
| expected | string \| object | Giá trị design/catalogue |
| actual | string \| object | Giá trị đo được |
| evidence | Evidence[] | Bắt buộc nếu `fail`; nếu thiếu → `unknown` |
| standardRef | string | Bắt buộc |
| severity | enum | Theo catalogue |
| findingId | string? | Có khi sinh finding |

### Finding (Bug)
Lỗi được báo cáo cho dev.

| Field | Type | Notes |
|---|---|---|
| id | string | Stable ID (xem dưới) |
| sessionId / pageId / checkId | string | FK |
| category | string | Group của check |
| title / description | string | |
| location | object | `{ selector, componentKey, viewport, state, url }` |
| reproductionSteps | string[] | |
| expected / actual | string \| object | |
| evidence | Evidence[] | ≥ 1, thiếu thì không tạo finding |
| standardRef | string | |
| severity | enum | `blocker` \| `major` \| `minor` |
| status | enum | `open → fixed → in_retest → qa_done \| qa_rejected` |
| history | HistoryEntry[] | Append-only |
| createdAt / updatedAt | ISO datetime | |

### Evidence
| Field | Type | Notes |
|---|---|---|
| type | enum | `screenshot` \| `dom` \| `computed` \| `axe` \| `manual` |
| path | string? | File trong `evidence/` nếu screenshot |
| content | string \| object? | DOM snippet / computed values / axe result |
| capturedAt | ISO datetime | |
| viewport / state | object | |
| source | string | Tool/browser đã dùng |

### HistoryEntry
| Field | Type | Notes |
|---|---|---|
| at | ISO datetime | |
| actor | string | `agent` \| `runner` \| `tester` |
| from / to | enum | Finding status |
| reason | string | Bắt buộc khi `qa_rejected` |
| evidence | Evidence[] | Evidence của lần retest |
| retestRoundId | string? | |

### RetestRound
| Field | Type | Notes |
|---|---|---|
| id | string | |
| sessionId | string | |
| findingIds | string[] | |
| startedAt / completedAt | ISO datetime | |
| results | array | `{ findingId, verdict: qa_done\|qa_rejected, evidence, reason? }` |

### Report
View render từ state, không phải source of truth.

| Field | Type | Notes |
|---|---|---|
| sessionId | string | |
| language | vi \| en | |
| summary | object | Count theo severity/status, pages pass/fail |
| findings | Finding[] | |
| phaseCoverage | object | Nhóm Phase 1 đã chạy; Phase 2 `not_run` |
| generatedAt | ISO datetime | |
| formats | object | `json`, `html`, `markdown` paths |
| share | object | Link/path hướng dẫn share; không tự push external |

## Stable finding ID

`F-<pageSlug>-<checkId>-<fingerprint8>`

- `fingerprint` = hash 8 ký tự của `normalize(selector) + componentKey + property + viewport + state`.
- Retest tính lại ID từ cùng page/check/location. Nếu selector thay đổi nhưng componentKey/property
  trùng, matcher dùng similarity fallback và đánh dấu `location_changed` để review, không tạo
  duplicate finding.
- Hai trang dùng cùng component vẫn có ID khác nhau vì `pageSlug` khác nhau.

## State transitions

```
open → fixed            (dev báo đã fix qua kênh trao đổi; tester/runner ghi nhận)
fixed → in_retest       (runner bắt đầu retest)
in_retest → qa_done     (evidence mới chứng minh đã hết lỗi)
in_retest → qa_rejected (còn lỗi; bắt buộc reason + evidence)
qa_rejected → fixed     (dev sửa lại)
```

Chỉ agent/test runner được chuyển `qa_done` hoặc `qa_rejected`. `qa_done` và `qa_rejected` là
trạng thái kết thúc của vòng hiện tại; không xóa finding, chỉ append history.

## Validation rules

- Finding `fail` phải có ≥ 1 evidence và `standardRef`; thiếu → `unknown`/`NEEDS_REVIEW`.
- Không ghi password/token vào bất kỳ file nào trong `output_uiux/`.
- `output_uiux/` phải nằm trong `.gitignore`.
- `phaseCoverage` phải ghi rõ nhóm Phase 2 là `not_run` ở v1.
- Report JSON phải validate bằng `contracts/report.schema.json`.
- Nếu finding có `location_changed`, runner MUST NOT tự chốt `qa_done`/`qa_rejected`; cần tester confirm.
- Catalogue MUST có `version`; rule thiếu `standard_url` hoặc `severity` bị reject.
- Tolerance mặc định design compare: spacing ±2px, font-size ±0.5px, line-height ±0.05, color ΔE00 ≤2.0; catalogue override per rule.
- Similarity fallback: cùng pageId/checkId/componentKey/property/viewport/state; selector khác nhưng componentKey+property trùng và Jaccard token selector ≥0.6 → candidate + `location_changed`.
- Severity override rubric: blocker = chặn mua hàng/checkout hoặc a11y nghiêm trọng; major = ảnh hưởng UX chính/WCAG AA; minor = cosmetic; override MUST có reason + evidence trong history.