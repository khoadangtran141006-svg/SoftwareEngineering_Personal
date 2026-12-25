# Triển khai bản dùng thử miễn phí

Hướng dẫn này dùng Neon PostgreSQL, Render Free cho API Docker và Vercel cho frontend. File `render.yaml` chỉ khai báo backend; Render chỉ theo dõi nhánh `main` và chỉ tự triển khai khi các kiểm tra trên commit đã đạt. Không đưa giá trị bí mật vào Git.

## 1. Tạo PostgreSQL trên Neon

1. Mở Neon Console, tạo project PostgreSQL mới trên gói Free và chọn region gần dịch vụ Render.
2. Mở trang **Connect** của project, chọn database và role vừa tạo, rồi lấy chuỗi kết nối **Direct** (không dùng endpoint pooled cho migration).
3. Lưu chuỗi này trong trình quản lý bí mật; giữ nguyên tham số SSL do Neon cung cấp, thường là `sslmode=require`. Không gửi chuỗi kết nối qua Git hoặc chat.
4. Database mới phải để trống; ứng dụng sẽ áp dụng Prisma và TypeORM migrations khi backend khởi động. Docker entrypoint cũng chạy seed Prisma có sẵn, thêm các món mẫu nếu chúng chưa có.

## 2. Tạo frontend trên Vercel

1. Tạo project từ repository GitHub và chọn thư mục `frontend` làm **Root Directory**. Framework được nhận diện là Next.js.
2. Thêm biến `NEXT_PUBLIC_API_URL` với URL gốc của web service Render, không có dấu gạch chéo cuối. Có thể tạo project trước, rồi cập nhật biến sau khi Render cung cấp URL.
3. Deploy production và ghi lại origin Vercel (scheme HTTPS và hostname, không có đường dẫn).

## 3. Tạo backend trên Render

1. Sau khi đưa thay đổi này lên `main`, mở Render Dashboard, chọn tạo **Blueprint** từ repository và nhánh `main`. Render đọc cấu hình tại `render.yaml`, build `backend/Dockerfile` và dùng Free web service.
2. Điền `DATABASE_URL` bằng chuỗi kết nối Direct của Neon; điền `JWT_SECRET` bằng một giá trị ngẫu nhiên, dài và riêng cho môi trường này; điền `FRONTEND_URL` bằng origin production Vercel.
3. Điền `OWNER_EMAIL`, `OWNER_PASSWORD`, `OWNER_NAME` để tạo chủ quán đầu tiên. Mật khẩu OWNER cần tối thiểu 12 ký tự gồm chữ thường, chữ hoa, số và ký hiệu.
4. Các biến thanh toán ngân hàng/SePay, SMTP và Google Sheets chỉ cần điền nếu bật các tích hợp tương ứng. Nếu không cấu hình SMTP, API production không gửi được email đặt lại mật khẩu.
5. Xác nhận Render triển khai thành công và kiểm tra endpoint gốc của API. Render cấp `PORT` cho tiến trình; backend lắng nghe cổng này. `DB_SSL=true` bật TLS cho TypeORM; chuỗi Neon giữ tham số SSL để Prisma migrate và seed cũng kết nối TLS.

## 4. Kết nối và triển khai lại frontend

1. Trong Vercel project settings, đặt `NEXT_PUBLIC_API_URL` thành URL gốc Render.
2. Deploy lại frontend vì `NEXT_PUBLIC_*` được đóng gói tại thời điểm build.
3. Nếu hostname production của Vercel thay đổi, cập nhật `FRONTEND_URL` ở Render và deploy lại API. Có thể liệt kê nhiều origin phân cách bằng dấu phẩy.
4. Kiểm tra tải menu, ảnh món, đăng nhập OWNER và thao tác tải ảnh món lên. Ảnh tải mới được lưu trong PostgreSQL; ảnh cũ trong `uploads` tiếp tục được phục vụ từ filesystem local khi chạy Compose.

## Tên biến môi trường

Nhập giá trị trong Render/Vercel dashboard theo mục đích; tài liệu không chứa giá trị bí mật.

| Dịch vụ | Tên biến | Ghi chú |
|---|---|---|
| Render | `DATABASE_URL` | Chuỗi kết nối Direct từ Neon, có tham số SSL |
| Render | `DB_SSL` | Blueprint bật TLS cho TypeORM |
| Render | `JWT_SECRET` | Bí mật ký JWT |
| Render | `FRONTEND_URL` | Origin Vercel được phép gọi API qua CORS |
| Render | `NODE_ENV` | Blueprint đặt `production` |
| Render | `PORT` | Render tự cấp; không cần nhập thủ công |
| Render | `TZ` | Blueprint đặt `Asia/Ho_Chi_Minh` |
| Render | `MOCK_PAYMENTS` | Blueprint đặt `false` |
| Render | `OWNER_EMAIL`, `OWNER_PASSWORD`, `OWNER_NAME` | Tài khoản OWNER đầu tiên |
| Render | `BANK_ID`, `BANK_ACCOUNT`, `BANK_ACCOUNT_NAME` | Tùy chọn, cấu hình VietQR |
| Render | `SEPAY_WEBHOOK_SECRET`, `SEPAY_WEBHOOK_API_KEY` | Tùy chọn, bảo vệ webhook SePay |
| Render | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Tùy chọn; cần cấu hình SMTP để gửi email đặt lại mật khẩu |
| Render | `GOOGLE_SHEETS_WEBHOOK_URL`, `GOOGLE_SHEETS_WEBHOOK_SECRET` | Tùy chọn, đồng bộ Google Sheets |
| Vercel | `NEXT_PUBLIC_API_URL` | URL gốc Render; cần đặt trước khi build |

## Tự triển khai và giới hạn gói miễn phí

Blueprint chỉ theo dõi `main`, với `autoDeployTrigger: checksPass`; vì vậy cần merge thay đổi lên `main`, và CI trên commit đó phải đạt trước khi Render tự triển khai. Không có bước tự triển khai từ nhánh feature.

Render Free có thể đưa web service vào trạng thái ngủ khi không hoạt động và filesystem của container không bền vững qua lần deploy/restart. Vì vậy ảnh tải lên được lưu trong PostgreSQL; không dùng filesystem Render để lưu dữ liệu người dùng. Neon Free cũng có hạn mức riêng, hãy theo dõi mức sử dụng trong dashboard.

Docker Compose local không đổi: volume `brewlite-uploads` tiếp tục phục vụ ảnh cũ tại `/uploads`, còn ảnh mới lưu trong database có thể dùng ở cả local và production.
