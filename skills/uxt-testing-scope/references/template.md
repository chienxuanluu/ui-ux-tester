# MẪU PHẠM VI KIỂM THỬ

Mục đích: Thống nhất những gì cần kiểm thử trước khi viết test case và thực hiện kiểm thử.

Cách dùng: Điền các phần trong ngoặc vuông và thêm hoặc bớt dòng theo task. Với mục không áp dụng, ghi “Không áp dụng” kèm lý do ngắn. 

# 1\. Thông tin task và mô tả thay đổi

Tóm tắt thay đổi để người đọc hiểu mục tiêu và phạm vi của task.

| Hạng mục | Nội dung |
| :---- | :---- |
| Tên task / Tính năng | \[Điền nội dung\] |
| Task link | \[Điền link\] |
| Tester phụ trách | \[Điền tên\] |
| Ngày lập scope | \[dd/mm/yyyy\] |
| Mô tả thay đổi / Mục tiêu | \[Tóm tắt 1–3 câu: thay đổi gì, ở đâu, nhằm mục đích gì\] |

# 2\. Các yêu cầu / Hành vi cần kiểm thử

Mỗi dòng là một yêu cầu hoặc hành vi cần xác nhận. Có thể dùng User Story nếu phù hợp; không cần viết chi tiết từng bước như test case.

| Mã | Yêu cầu / Hành vi cần kiểm thử | Kết quả mong đợi chính | Ưu tiên |
| :---- | :---- | :---- | :---- |
| YC-01 | \[Điền nội dung\] | \[Điền kết quả\] | \[Cao / Vừa / Thấp\] |
| YC-02 |  |  |  |
| YC-03 |  |  |  |

# 3\. Đối tượng và điều kiện kiểm thử

Chỉ liệt kê đối tượng và điều kiện liên quan đến thay đổi. Ghi rõ giá trị cần kiểm tra và lý do lựa chọn; không mặc định kiểm tra mọi tổ hợp.

| Nhóm điều kiện | Đối tượng / Cấu hình cần test | Lý do cần kiểm thử |
| :---- | :---- | :---- |
| Nhóm người dùng | \[Merchant / Khách chưa đăng nhập / Khách đăng nhập / B2B…\] | \[Điền lý do\] |
| Store / Plan / Theme | \[Store URL, plan app, Shopify plan, theme và version liên quan\] |  |
| Thiết bị / Trình duyệt | \[Các thiết bị và trình duyệt cần kiểm tra\] |  |
| Cấu hình / Dữ liệu | \[Markets, currency, sản phẩm, biến thể, tồn kho, dữ liệu trống…\] |  |
| Môi trường / Bản build | \[Staging / Production; phiên bản hoặc link bản cần test\] |  |

# 4\. Khu vực liên quan cần kiểm tra lại

Liệt kê các khu vực có thể bị ảnh hưởng ngoài chức năng được sửa trực tiếp. Ví dụ: thay đổi Bundle có thể ảnh hưởng cart, discount hoặc gift/add-on.

| Khu vực / Luồng liên quan | Nội dung cần kiểm tra lại | Lý do / Liên hệ với thay đổi |
| :---- | :---- | :---- |
| \[Điền khu vực\] | \[Điền nội dung\] | \[Điền lý do\] |
|  |  |  |

# 5\. Trường hợp biên và rủi ro cần chú ý

Ghi các tình huống dễ lỗi hoặc gây ảnh hưởng lớn. Ví dụ: giá trị min/max, sold out, thao tác liên tục, lỗi lưu hoặc xung đột cấu hình.

| Tình huống / Rủi ro | Kết quả cần đảm bảo | Ưu tiên |
| :---- | :---- | :---- |
| \[Điền tình huống\] | \[Điền kết quả\] | \[Cao / Vừa / Thấp\] |
|  |  |  |

# 6\. Ngoài phạm vi kiểm thử

Ghi rõ nội dung chủ động không kiểm thử trong task này và lý do. Nếu còn chờ xác nhận phạm vi, nêu rõ người cần xác nhận.

| Nội dung không kiểm thử | Lý do / Căn cứ loại trừ |
| :---- | :---- |
| \[Điền nội dung\] | \[Điền lý do\] |
|  |  |

