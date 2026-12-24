# Báo cáo kiểm thử nghiệp vụ

Ngày chạy: 2026-12-24  
Phạm vi: kiểm thử backend và kiểm tra build; chưa thực hiện kiểm thử thủ công trên trình duyệt.

## Môi trường và kết quả tổng quát

- Database tích hợp: PostgreSQL `brewlite_test`, container `brewlite-test`, cổng `5433`.
- Database ứng dụng không được dùng cho E2E. Các suite migration/integration có thể xóa schema của database test.
- `npm --prefix backend run build`: đạt.
- `npm --prefix backend test`: đạt, 13 test files / 60 tests.
- `npm --prefix backend run test:e2e` với `TEST_DB_PORT=5433` và `TEST_DB_NAME=brewlite_test`: đạt, 10 test files / 65 tests.
- Kiểm thử focused giao dịch đến sau hạn trên cùng database test: đạt, 1 test.
- `npm --prefix frontend run build`: đạt trong phiên làm việc này; chưa chạy lại sau các thay đổi chỉ ở backend/test.

## Khách hàng

| Luồng | Kết quả | Cách kiểm tra |
|---|---|---|
| Tạo đơn, lịch sử đơn, validate request và quyền truy cập | Đã test | `orders.e2e-spec.ts`; thuộc full E2E 65/65 |
| Thanh toán mô phỏng bằng thẻ; thanh toán ví đúng/sai OTP; idempotency và thử lại sau thất bại | Đã test ở backend | `payments.e2e-spec.ts`, `business.e2e-spec.ts`; thuộc full E2E 65/65 |
| Giữ kho, hủy đơn, hoàn kho và xử lý đơn quá hạn | Đã test ở backend | `business.e2e-spec.ts`; thuộc full E2E 65/65 |
| Thao tác giao diện khách, thanh toán QR trên trình duyệt, tải lại trang và polling trạng thái | **chưa test** | Chưa chạy kiểm thử thủ công hoặc E2E frontend |

## Nhân viên

| Luồng | Kết quả | Cách kiểm tra |
|---|---|---|
| Quyền xem danh sách đơn pha chế và cập nhật trạng thái qua API | Đã test | `orders.e2e-spec.ts`; thuộc full E2E 65/65 |
| Quyền nhân viên không truy cập trang quản lý chỉ dành cho OWNER | Đã test | `admin-permissions.e2e-spec.ts`; thuộc full E2E 65/65 |
| Giao diện `/staff/counter`: chọn size/topping, tạo đơn và nhận VietQR | **chưa test** | Chưa chạy kiểm thử thủ công trên trình duyệt |
| In phiếu, thao tác ca và các luồng tại quầy trên giao diện | **chưa test** | Chưa chạy kiểm thử thủ công trên trình duyệt |

## Chủ quán (OWNER)

| Luồng | Kết quả | Cách kiểm tra |
|---|---|---|
| Đọc ma trận quyền OWNER; từ chối truy cập quản lý quyền đối với CUSTOMER/STAFF | Đã test | `admin-permissions.e2e-spec.ts`; thuộc full E2E 65/65 |
| Từ chối lọc CSV theo GrabFood/ShopeeFood và vẫn xuất được đơn lịch sử khi không lọc kênh | Đã test qua API | `admin-permissions.e2e-spec.ts`; thuộc full E2E 65/65 |
| SePay báo tiền sau khi đơn hết hạn: lưu giao dịch với outcome `ORDER_EXPIRED`, hủy đơn, hoàn kho và không tạo Payment thành công | Đã test trên PostgreSQL test | `business.e2e-spec.ts`; test focused và full E2E đều đạt |
| Mở trang đối soát để xem/đóng giao dịch, dashboard và báo cáo trên trình duyệt | **chưa test** | Chưa chạy kiểm thử thủ công hoặc E2E giao diện |
| Nút Xóa món, topping và mã khuyến mãi trên giao diện | **chưa test** | Chưa chạy kiểm thử giao diện; báo cáo này không xác nhận thao tác thực tế trên trình duyệt |

## Ghi chú

- `MOCK_PAYMENTS` chỉ được bật trong setup của test; `.env` vẫn đặt `MOCK_PAYMENTS=false`, Compose dùng mặc định `false`.
- Lần chạy full E2E đầu tiên chưa đạt do thiếu test config và lệch schema unique constraint. Sau khi cập nhật cấu hình test và migration tương thích, lần chạy cuối đạt 65/65.
- Kết quả backend không thay thế kiểm thử giao diện thủ công; các luồng được ghi **chưa test** cần được kiểm tra trên app đang chạy trước khi nghiệm thu UX.
