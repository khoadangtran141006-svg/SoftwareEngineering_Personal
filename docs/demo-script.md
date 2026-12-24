# Kịch bản demo (Sprint Review / bàn giao)

Thời lượng gợi ý: 10–12 phút. Mỗi bước có kết quả mong đợi để tự kiểm tra trước buổi demo.

## 0. Chuẩn bị

```bash
cp .env.example .env     # đặt DB_PASSWORD, JWT_SECRET; thêm STAFF_EMAIL, STAFF_PASSWORD để dùng tài khoản barista
docker compose up --build
```

Mở `http://localhost:3000`. Backend ở `http://localhost:3001`.

**Dữ liệu thử**

| Mục | Giá trị | Kết quả |
|---|---|---|
| Mã khuyến mãi | `BREW10` | Giảm 10% tạm tính |
| Phương thức đơn online | VietQR | QR chứa đúng số tiền và mã tham chiếu đơn |
| Xác nhận chuyển khoản | Webhook SePay hợp lệ | Đơn chuyển sang PAID |

## 1. Luồng chính (happy path)

1. Mở Menu → thấy lưới 5 món có ảnh, tên, giá.
2. Chọn một món → chọn size (S/M/L) và topping → giá thay đổi theo lựa chọn.
3. Thêm vào giỏ → badge giỏ hàng tăng; vào giỏ sửa số lượng, xóa, thấy tổng tiền.
4. Đăng ký tài khoản mới rồi đăng nhập.
5. Thanh toán: nhập `BREW10` → bấm **Áp dụng** → thấy dòng giảm giá.
6. Chọn thanh toán **VietQR**, quét mã và chuyển đúng số tiền/nội dung trên QR.
7. Sau khi SePay xác nhận webhook, màn hình chuyển sang trạng thái **PAID**.
8. Trang Profile hiển thị điểm thưởng (1 điểm cho mỗi 10.000đ sau giảm).
9. Lịch sử đơn hiển thị đơn vừa đặt với phương thức VietQR.

## 2. Các trường hợp lỗi và biên

| Thao tác | Kết quả mong đợi |
|---|---|
| Đăng ký `abc@gmail.co` | Báo "Ý bạn là abc@gmail.com?" |
| Gửi API thanh toán bằng thẻ hoặc ví | HTTP 400; không gọi cổng thanh toán |
| Webhook sai tài khoản, số tiền hoặc mã tham chiếu | Giao dịch được lưu để đối soát, đơn không chuyển sang PAID |
| Webhook SePay gửi lặp cùng transaction ID | Không ghi nhận thanh toán trùng |
| Món còn 18, thêm nhiều lần | Tổng số lượng không vượt 18; nút `+` bị khóa |
| Mã khuyến mãi sai | Báo lỗi, không trừ kho |

## 3. Hủy đơn và hoàn kho

1. Tạo một đơn chưa thanh toán.
2. Vào Lịch sử đơn → bấm **Hủy đơn** → trạng thái thành "Đã hủy".
3. Mở lại trang chi tiết món: số lượng còn lại tăng trở lại.
4. Đơn **đã thanh toán** không có nút Hủy.
5. (Tùy chọn) đặt `ORDER_EXPIRY_MINUTES=1` trong `.env`, chạy lại, tạo đơn chưa thanh toán rồi chờ khoảng 2 phút: đơn tự hủy và hoàn kho.

## 4. Vai barista (STAFF)

1. Mở cửa sổ ẩn danh (hoặc trình duyệt khác), đăng nhập bằng `STAFF_EMAIL` / `STAFF_PASSWORD`, mở `http://localhost:3000/staff`.
2. Đơn đã thanh toán ở bước 1 hiện ở cột **Đơn mới**. Bấm **Nhận đơn** → thẻ chuyển sang **Đang pha chế** → **Pha xong** → **Đã giao khách**.
3. Ở cửa sổ của khách, trang **Lịch sử đơn hàng** tự cập nhật trạng thái trong vòng 15 giây (Đang chuẩn bị → Sẵn sàng nhận → Hoàn thành).
4. Nút **Hủy** của barista hoàn lại tồn kho.

Bằng API (tùy chọn), thay email và mật khẩu bằng `STAFF_EMAIL`, `STAFF_PASSWORD`:

```powershell
$body = @{ email = "staff@brewlite.local"; password = "mat-khau-cua-ban" } | ConvertTo-Json
$login = Invoke-RestMethod -Method Post -Uri http://localhost:3001/auth/login -ContentType "application/json" -Body $body
$h = @{ Authorization = "Bearer $($login.accessToken)" }
Invoke-RestMethod -Uri http://localhost:3001/orders/staff -Headers $h
Invoke-RestMethod -Method Patch -Uri http://localhost:3001/orders/1/status -Headers $h -ContentType "application/json" -Body '{"status":"PREPARING"}'
```

Thử nhảy sai (ví dụ PAID → COMPLETED) sẽ nhận lỗi 400; tài khoản khách gọi `/orders/staff` nhận lỗi 403.

## 5. Đo thời gian phản hồi (yêu cầu < 500 ms)

```bash
node scripts/measure-latency.mjs --runs 15 --markdown
node scripts/measure-latency.mjs --email <email> --password <mật khẩu> --markdown   # thêm endpoint cần đăng nhập
```

Mã thoát 0 nghĩa là mọi endpoint có p95 dưới 500 ms. Dán bảng Markdown vào [testing.md](testing.md).

## 6. Sprint Retrospective và phản hồi

Trình bày [retrospective.md](retrospective.md), sau đó ghi nhận phản hồi của "khách hàng" vào [product-backlog.md](product-backlog.md) (mục 6).
