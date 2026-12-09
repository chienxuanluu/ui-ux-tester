# Feature Specification: ui-ux-tester — QA UI/UX theme Shopify

**Feature Branch**: `001-shopify-theme-ui-qa`

**Created**: 2026-12-09

**Status**: Draft

**Input**: Mô tả của người dùng: "Plugin Claude Code QA/validate UI/UX cho Shopify theme preview; yêu cầu đầy đủ trong `mo_ta_chung.md`, tuân theo `.specify/memory/constitution.md`."

## Clarifications

### Session 2026-12-09

- Q: Khi phiên QA có design Figma, Figma MCP có bắt buộc phải dùng để chạy design parity không? → A: Optional, ưu tiên Figma MCP khi khả dụng; thiếu/lỗi thì fallback export screenshot hoặc số đo thủ công và đánh dấu `NEEDS_REVIEW`.
- Q: Tool có dùng ClickUp MCP để tạo ticket, comment, cập nhật trạng thái không? → A: Không dùng ClickUp; chỉ tạo report local và chia sẻ link.
- Q: Tool có dùng Google Sheets connector để đọc/ghi QA sheet không? → A: Không dùng Google Sheets; report local + link chia sẻ.
- Q: Tool có dùng Shopify Dev MCP để tra cứu API/Liquid schema và yêu cầu theme không? → A: Optional; dùng khi khả dụng, thiếu thì dùng checklist + kiến thức hiện có.
- Q: Khi MCP thiếu, tool có được dùng built-in browser để lấy context read-only không? → A: Có, read-only; nếu built-in browser không khả dụng thì được dùng Claude in Chrome (`mcp__claude-in-chrome__*`) làm fallback read-only, và Playwright channel Chrome được phép cho automated checks/fallback.
- Q: Khi không có Figma design, check typography/spacing nên dựa vào ngưỡng nào? → A: Chuẩn tối thiểu khách quan (WCAG/Shopify) làm fail; heuristic typography/spacing không có chuẩn tham chiếu thì gắn `advisory`, không tính là bug chặn release.
- Q: Severity của finding nên được gán theo tiêu chí nào? → A: Catalogue default + impact override có lý do; severity mặc định từ catalogue, override theo impact phải ghi lý do trong history.
- Q: Report nên được chia sẻ cho dev bằng cơ chế nào mặc định? → A: Local HTML + hướng dẫn tunnel; tool không tự spawn tunnel hay gọi dịch vụ ngoài.
- Q: Khi retest mà selector của finding đã thay đổi, tool nên khớp finding cũ thế nào? → A: Similarity fallback theo componentKey/property/viewport + đánh dấu `location_changed`; cần tester confirm trước khi chốt QA.
- Q: Concurrency mặc định (3 trang, 2 nhóm check/trang, 6 browser contexts) có phù hợp máy team không? → A: Giữ default 3/2/6 và cho cấu hình per session.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - QA một trang theme theo checklist chuẩn (Priority: P1)

Tester khởi chạy một phiên QA cho một trang cụ thể (home, collection, PDP hoặc page tùy chỉnh) trên theme preview. Công cụ thu thập thông tin hiển thị và DOM của trang, đối chiếu với catalogue chuẩn (typography, spacing, DOM/W3C, a11y/Shopify Theme Store) và trả về danh sách finding có evidence, severity, vị trí và chuẩn tham chiếu.

**Why this priority**: Đây là giá trị cốt lõi, thay thế công việc kiểm tra thủ công từng trang và là nền cho mọi luồng khác.

**Independent Test**: Chạy phiên QA trên một trang preview đã biết trước có lỗi typography và spacing; xác nhận cả hai finding xuất hiện với evidence và standard reference, không có finding giả.

**Acceptance Scenarios**:

1. **Given** preview URL hợp lệ và trang được chọn, **When** tester chạy QA, **Then** report liệt kê finding theo nhóm kiểm tra, mỗi finding có ID, severity, vị trí, evidence, expected/actual và standard reference.
2. **Given** trang không có lỗi, **When** chạy QA, **Then** report ghi nhận pass cho các nhóm đã kiểm tra và không tạo finding giả.
3. **Given** thiếu input (design, preview hoặc danh sách trang), **When** bắt đầu phiên, **Then** công cụ hỏi lại và không chạy khi chưa đủ input.
4. **Given** tester chọn preset env, **When** chạy phiên, **Then** công cụ đọc cấu hình theme preview, tạo link localhost không password và dùng link đó để test.

---

### User Story 2 - Đối chiếu thiết kế Figma (Priority: P2)

Tester cung cấp Figma file/frame tương ứng với trang cần QA. Công cụ lấy design context, so sánh với giao diện thực tế (typography, spacing, màu, kích thước, layout) và báo các sai khác có bằng chứng.

**Why this priority**: Design parity là mục tiêu chính của quy trình hiện tại; giúp phát hiện lỗi "khác design" mà checklist chuẩn không bắt được.

**Independent Test**: Dùng một frame Figma và preview đã biết có sai khác spacing; xác nhận finding chỉ ra đúng vị trí và giá trị design vs thực tế.

**Acceptance Scenarios**:

1. **Given** Figma frame và preview cùng viewport/state, **When** chạy so sánh, **Then** công cụ báo sai khác theo từng thuộc tính (typography, spacing, màu, kích thước) kèm giá trị design và giá trị thực tế.
2. **Given** Figma MCP không khả dụng, **When** chạy so sánh, **Then** công cụ dùng fallback đã document (export screenshot/số đo thủ công) hoặc đánh dấu `NEEDS_REVIEW`, không bịa giá trị design.
3. **Given** design không có frame tương ứng hoặc frame khác viewport, **When** chạy so sánh, **Then** công cụ báo rõ giới hạn và không coi là pass.

---

### User Story 3 - Report sống và vòng retest (Priority: P3)

Sau khi test, tester nhận một report có thể chia sẻ cho dev qua link. Dev sửa lỗi và báo đã fix qua kênh trao đổi; tester yêu cầu retest; công cụ kiểm tra lại, cập nhật trạng thái `qa_done` hoặc `qa_rejected` kèm evidence mới. Trạng thái và lịch sử được lưu bền vững trong report local.

**Why this priority**: Report sống và vòng retest là điều kiện để dev fix triệt để và đóng ticket, tránh lặp lại kiểm tra thủ công.

**Independent Test**: Tạo report có một bug, đánh dấu fixed, chạy retest trên phiên bản đã sửa; xác nhận trạng thái chuyển đúng và có evidence mới trong lịch sử.

**Acceptance Scenarios**:

1. **Given** report có bug `open`, **When** dev báo đã fix và tester chạy retest, **Then** trạng thái chuyển `in_retest` rồi `qa_done` nếu bug đã hết, hoặc `qa_rejected` kèm lý do nếu còn lỗi.
2. **Given** report đã có lịch sử, **When** xem report, **Then** mỗi thay đổi trạng thái hiển thị ai đổi, khi nào và evidence tương ứng.
3. **Given** dev chưa sửa xong, **When** retest, **Then** report giữ nguyên bug với evidence mới và ghi rõ yêu cầu cần fix.

---

### User Story 4 - Test song song nhiều trang và nhóm check (Priority: P4)

Tester chọn nhiều trang (home, collection, PDP, page...) và công cụ chạy kiểm tra song song theo từng trang và từng nhóm check độc lập, sau đó tổng hợp thành một report duy nhất không trùng lặp.

**Why this priority**: Theme có nhiều trang; chạy tuần tự làm mất lợi ích về thời gian của công cụ.

**Independent Test**: Chọn 3 trang có lỗi đã biết; xác nhận cả 3 được kiểm tra trong một phiên và report tổng hợp đủ finding.

**Acceptance Scenarios**:

1. **Given** nhiều trang được chọn, **When** chạy phiên, **Then** công cụ chạy song song theo trang và theo nhóm check độc lập, rồi tổng hợp kết quả vào một report.
2. **Given** một trang lỗi hoặc không tải được, **When** chạy phiên, **Then** report ghi nhận trang đó thất bại và vẫn hoàn tất các trang còn lại.
3. **Given** hai trang có cùng một component bị lỗi, **When** tổng hợp, **Then** report ghi nhận hai vị trí riêng biệt, không gộp mất vị trí.

### Edge Cases

- Figma MCP bị rate limit/limit frame hoặc file không truy cập được.
- Preview URL có password; preset env thiếu/sai; `shopify theme dev` không chạy được.
- Trang có nội dung động: lazy-load, carousel, animation, A/B test, localization.
- Cùng một component xuất hiện nhiều trang; lỗi toàn cục vs lỗi cục bộ.
- Design mâu thuẫn với chuẩn a11y/W3C (ví dụ contrast thấp): chuẩn thắng, finding ghi rõ.
- Evidence không chụp được do trang chặn hoặc lỗi mạng.
- Dev đánh dấu fixed nhưng lỗi vẫn còn; retest phải reject kèm evidence.
- Report được tạo khi chưa có link chia sẻ (tunnel chưa sẵn sàng).
- Built-in browser không khả dụng: chuyển sang Claude in Chrome hoặc Playwright channel Chrome (read-only); nếu cả hai không dùng được thì dừng và báo tester.
- Selector thay đổi khi retest: similarity fallback + `location_changed`, cần tester confirm trước khi chốt QA.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Người dùng MUST có thể bắt đầu phiên QA bằng prompt, chỉ định design (Figma), nguồn preview (URL hoặc preset env) và phạm vi trang.
- **FR-002**: Công cụ MUST phát hiện input thiếu và hỏi lại trước khi chạy; MUST đề xuất lựa chọn thay thế khi nguồn design hoặc preview không khả dụng. Khi thiếu design source, MUST hỏi user có Figma hay không (link/frame, screenshot/export, manual measurements, hoặc none) trước khi chạy; không được tự ý bỏ qua design parity.
- **FR-003**: Công cụ MUST cho tester chọn phạm vi trang trước khi test (home, collection, PDP, page tùy chỉnh...).
- **FR-004**: Với preset env, công cụ MUST đọc cấu hình theme preview, chạy theme dev và lấy link localhost không password để test.
- **FR-005**: Công cụ MUST ưu tiên lấy design context qua Figma MCP khi khả dụng (optional); khi MCP chưa cấu hình hoặc lỗi, MUST dùng fallback export screenshot/số đo thủ công và đánh dấu `NEEDS_REVIEW`, không chặn các check khác.
- **FR-006**: Công cụ MUST kiểm tra typography (font, size, weight, line-height, letter-spacing, màu) theo design khi có; khi không có design, MUST fail theo chuẩn tối thiểu khách quan (WCAG/Shopify) và gắn `advisory` cho heuristic không có chuẩn tham chiếu.
- **FR-007**: Công cụ MUST kiểm tra spacing (padding, margin, gap, alignment) theo design khi có; khi không có design, MUST fail theo chuẩn tối thiểu khách quan và gắn `advisory` cho heuristic không có chuẩn tham chiếu.
- **FR-008**: Công cụ MUST kiểm tra DOM/W3C (href rỗng, heading hierarchy, semantic, alt text, label...) và a11y/Shopify Theme Store (contrast, focus, keyboard, ARIA...).
- **FR-009**: (Phase 2) Công cụ MUST kiểm tra các action có nghĩa (quickview, change variant...) hoạt động đúng trên preview.
- **FR-010**: (Phase 2) Với perfect pixel, MUST dùng số đo + so sánh side-by-side với tolerance theo catalogue; pixel-diff tuyệt đối chỉ dùng khi phương pháp được document.
- **FR-011**: Mỗi finding MUST có ID ổn định, severity, vị trí (page/section/viewport/state), bước tái hiện, evidence, expected vs actual và standard reference. Severity mặc định lấy từ catalogue; override theo impact MUST ghi lý do trong history.
- **FR-012**: Công cụ MUST đánh dấu `UNKNOWN`/`NEEDS_REVIEW` thay vì tạo finding khi thiếu evidence.
- **FR-013**: Công cụ MUST tạo report sống từ nguồn dữ liệu máy đọc được, có trạng thái bug, lịch sử thay đổi và link chia sẻ cho dev. Lệnh share MUST in path HTML và hướng dẫn tunnel; MUST NOT tự spawn tunnel hay gọi dịch vụ ngoài.
- **FR-014**: Công cụ MUST hỗ trợ vòng `open → fixed → in_retest → qa_done | qa_rejected`; dev báo `fixed` qua kênh trao đổi, chỉ agent/test runner được chốt QA sau retest có evidence. Khi selector thay đổi, MUST dùng similarity fallback theo componentKey/property/viewport và đánh dấu `location_changed`; MUST NOT tự chốt QA khi chưa có tester confirm.
- **FR-015**: Công cụ MUST chạy song song theo trang và theo nhóm check độc lập (subagent riêng) với giới hạn concurrency cấu hình được (mặc định 3 trang, 2 nhóm/trang, 6 browser contexts); MUST tổng hợp kết quả, không trùng lặp và không làm mất finding.
- **FR-016**: Ngôn ngữ output của report MUST cấu hình được (tối thiểu vi/en).
- **FR-017**: Công cụ MUST dùng mô hình lai: Claude built-in browser (`mcp__Claude_Browser__*`) cho khám phá, visual review và thao tác tương tác; Playwright (headless Chromium hoặc channel Chrome) cho kiểm tra tự động lặp lại (DOM/computed style, screenshot, axe) và chạy song song. Khi built-in browser không khả dụng, MAY dùng Claude in Chrome (`mcp__claude-in-chrome__*`) làm fallback read-only; Playwright channel Chrome cũng được phép cho automated checks/fallback.
- **FR-018**: Trạng thái bug sống MUST lưu trong thư mục `output_uiux/` dưới dạng file JSON/Markdown máy đọc được; thư mục này là output sinh ra, MUST NOT commit lên git (nằm trong `.gitignore`).
- **FR-019**: Phạm vi v1 (Phase 1) MUST gồm typography, spacing, DOM/W3C và a11y/Shopify Theme Store; action, perfect pixel (số đo + tolerance), performance (Lighthouse) và browser matrix thuộc Phase 2 sau khi core ổn định.
- **FR-020**: Report MUST ghi rõ nhóm check nào thuộc Phase 1/Phase 2 và nhóm nào chưa chạy, để tester biết phạm vi đã kiểm tra.
- **FR-021**: Công cụ SHOULD dùng Shopify Dev MCP khi khả dụng để tra cứu API/Liquid schema và theme requirements; thiếu MCP MUST không chặn các check khác.
- **FR-022**: Mọi fallback browser (Claude in Chrome, Playwright channel Chrome) MUST giữ chế độ read-only; thao tác ghi ra hệ thống ngoài chỉ được thực hiện sau khi hiển thị nội dung và nhận approval.

### Key Entities

- **Test Session**: một lần QA; gồm mã phiên/tham chiếu, nguồn design, nguồn preview, danh sách trang, môi trường, trạng thái tổng thể.
- **Page Under Test**: trang + viewport + state được kiểm tra.
- **Check Result**: kết quả của một mục trong catalogue (pass/fail/unknown) kèm evidence.
- **Finding (Bug)**: lỗi phát hiện; có ID, severity, vị trí, evidence, expected/actual, standard reference, trạng thái.
- **Report**: tập finding + trạng thái + lịch sử + link chia sẻ; nguồn dữ liệu nằm trong `output_uiux/` (không commit).
- **Retest Round**: lần kiểm tra lại một hoặc nhiều finding, kèm evidence và kết luận.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: QA một bộ 3 trang chính (home, collection, PDP) hoàn tất trong ≤ 30 phút kể từ khi có đủ input, giảm ≥ 50% so với quy trình thủ công hiện tại.
- **SC-002**: ≥ 95% finding trong report có evidence tái hiện được và standard reference; tỷ lệ finding không tái hiện được (false positive) ≤ 5%.
- **SC-003**: 100% bug được dev đánh dấu `fixed` phải trải qua retest trước khi chuyển `qa_done` hoặc `qa_rejected`.
- **SC-004**: ≥ 90% dev được hỏi xác nhận report đủ rõ để fix mà không cần hỏi lại tester (khảo sát sau 3 phiên đầu).
- **SC-005**: Test song song 4 trang (và các nhóm check độc lập trong trang) hoàn tất trong ≤ 150% thời gian của một trang chạy đơn lẻ (đo trên cùng môi trường).
- **SC-006**: 100% finding được map về catalogue chuẩn (W3C/WCAG/Shopify Theme Store) hoặc được đánh dấu `advisory`.

## Assumptions

- Tester có quyền truy cập Figma file/frame và Shopify store/theme preview tương ứng.
- Figma MCP sẽ được cấu hình khi dùng design parity; nếu thiếu, công cụ dùng fallback và báo rõ (theo constitution).
- Shopify Dev MCP là optional cho tra cứu API/Liquid schema; nếu thiếu, dùng checklist và kiến thức hiện có.
- Browser policy: theo FR-017 (built-in primary; Playwright Chromium/Chrome channel cho automation; Claude in Chrome read-only fallback).
- v1 không tích hợp ClickUp và Google Sheets; ticket/sheet (nếu có) do tester xử lý thủ công bên ngoài tool.
- v1 chỉ kiểm tra Liquid/HTML/CSS trên theme preview; không kiểm tra checkout, backend, email hay app ngoài theme.
- Viewport mặc định: desktop 1440px và mobile 390px cho mỗi trang; tester có thể chọn thêm.
- Trang được test ở trạng thái ổn định: animation dừng, lazy-load đã tải, dữ liệu seed nhất quán.
- Ngôn ngữ report mặc định là tiếng Anh cho dev; có thể đổi sang tiếng Việt theo cấu hình.
- Stack và kiến trúc kỹ thuật sẽ được quyết định ở bước plan/design, không ràng buộc trong spec.
- Trạng thái bug lưu trong `output_uiux/` (JSON/Markdown), không commit lên git.
- Phase 1 gồm typography, spacing, DOM/W3C, a11y; action, perfect pixel, performance (Lighthouse) và browser matrix thuộc Phase 2.
- Performance (Lighthouse perf/a11y) và browser matrix theo Shopify Theme Store thuộc Phase 2; v1 không gate các mục này.
- Khi không có Figma: typography/spacing dùng chuẩn tối thiểu khách quan + `advisory` cho heuristic; không tự đặt team scale riêng.
- Severity mặc định từ catalogue; override theo impact phải có lý do trong history.
- Share report: local HTML + hướng dẫn tunnel; không tích hợp Golive/ngrok/localtunnel trong v1.
- Retest matching: similarity fallback + `location_changed` review; không tự đóng khi vị trí đổi.
- Concurrency mặc định 3 trang / 2 nhóm / 6 contexts; cấu hình per session.
- Tolerance mặc định design compare: spacing ±2px, font-size ±0.5px, line-height ±0.05, color ΔE00 ≤2.0; catalogue override per rule.
- Ngưỡng tối thiểu WCAG/Shopify và severity override rubric được định nghĩa trong `standards/catalogue.yaml` (version hóa).