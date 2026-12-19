# Checklist chung của team (Theme Frontend)

Nguồn: Google Sheet `160-RjEgeB5HAPNgiwKhWevibGEO3-DRYjXr3b1pRzgw`, tab `Theme Frontend`. Chỉ **đọc**, không sửa file này.

## Cách lấy đúng phần cần

Sheet chia theo nhóm: cột A là số thứ tự nhóm, cột B là tên nhóm (vd. `Check Home Page`), các dòng dưới là case (`HOM_1`…), đến dòng có số nhóm tiếp theo.

1. `get_values` `Theme Frontend!A1:B1400` (một lần, lưu `RUN/team-checklist-index.json`): lấy danh sách nhóm + dòng bắt đầu/kết thúc.
2. Chọn nhóm theo trang của task:

| Trang của task | Nhóm cần đọc |
|---|---|
| Mọi trang | `Quy trình check Theme Frontend` (QT_FE), `Check Menu` (MEN) |
| Home | `Check Home Page` (HOM) |
| Collection | `Check Collection Page` (COL) |
| Collection list | `Check Collection list page` (COL_L) |
| Product | `Check Product page` (PROD) |
| Blog / Post | `Check Blog page` (BLOG) / `Check Post page` (POST) |
| Contact | `Check Contact page` (CONT) |
| Landing | `Check Landing page` (LAND) |
| Có cart mini / search / quick view / quick add trên trang | nhóm tương ứng (MINI_C, SER, Q_VIEW, Q_ADD) — chỉ khi task có phần đó |

3. `get_values` `Theme Frontend!B<start>:G<end>` cho từng nhóm đã chọn → lưu `RUN/team-checklist.json`. Không đọc nhóm không liên quan (Login, Register, Account… chỉ khi task là trang đó).

Không đọc được sheet (không có quyền) → dùng danh sách tối thiểu dưới đây và ghi chú trong báo cáo.

## Danh sách tối thiểu (luôn kiểm)

- **Chính tả**: mọi text trên trang (compare-texts `spelling` + đọc lướt text không có trong Figma như menu, footer).
- **Hover**: button, link, menu, ảnh product/collection có trạng thái hover; nếu design có màu hover thì đúng màu.
- **Link**: menu và CTA không dùng `#`, không 404, không ra trang trống.
- **Badge**: cùng loại thì cùng style (bo góc, typography, kích thước, màu).
- **Giá**: giá sale khác giá thường (màu / style / vị trí) và **thống nhất toàn trang**.
- **Lặp**: trong một section không lặp text, ảnh, sản phẩm.
- **Ảnh**: nét, đúng ảnh và thứ tự theo design (bỏ qua ảnh sản phẩm do dữ liệu store).
- **Căn lề**: các item cân đối, thẳng lề.

Lỗi từ checklist mà không gắn được case nào → tên bug vẫn theo quy ước `[Bug] …`, trong state ghi `case_ids: ["[Checklist] <ID>"]`.
