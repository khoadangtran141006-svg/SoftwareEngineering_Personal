# Bi Kaffee

## Vận hành Bi Kaffee

- Đăng nhập có ba lựa chọn Khách hàng, Nhân viên và Chủ quán. Tài khoản STAFF đăng nhập bằng mã nhân viên/PIN sáu số; chủ quán cấp mã và PIN trong `/staff/staff`. PIN ban đầu phải được đổi sau lần đăng nhập đầu. Tài khoản bị khóa sẽ bị từ chối ở backend ngay cả khi JWT chưa hết hạn.
- Khách xem menu công khai, đặt món và theo dõi lịch sử. Trong môi trường bán thật, cấu hình `BANK_ID`, `BANK_ACCOUNT`, `BANK_ACCOUNT_NAME` để hiển thị VietQR; nhân viên xác nhận chuyển khoản trong quầy. Tiền mặt được chọn trực tiếp ở bước thanh toán.
- Giao diện quản trị tối ưu điện thoại; nhân viên có bán hàng, pha chế và doanh thu ca. Chủ quán có tổng quan, đơn hàng CSV, kho, menu, báo cáo, nhân viên, phân quyền và cài đặt.
- PWA dùng tên và icon Bi Kaffee, có trang offline; service worker không lưu cache cho API, tài khoản, đơn hàng, thanh toán hay lịch sử.
- Mật khẩu OWNER mới cần tối thiểu 12 ký tự, chữ hoa, chữ thường, số và ký hiệu. Đặt `OWNER_EMAIL`, `OWNER_PASSWORD`, `OWNER_NAME` trước lần chạy đầu; seed không ghi đè tài khoản OWNER đã tồn tại.
- Đồng bộ Sheets là tùy chọn. Cấu hình `GOOGLE_SHEETS_WEBHOOK_URL` và `GOOGLE_SHEETS_WEBHOOK_SECRET`; xem [hướng dẫn Google Sheets](docs/google-sheets-sync.md). Lỗi Google được giữ trong hàng đợi và thử lại.

Database giữ tên volume `brewlite-data` để nâng cấp không làm mất dữ liệu cũ. Migration mới chỉ bổ sung cột, chỉ mục và bảng.

[![CI](https://github.com/khoadangtran141006-svg/SoftwareEngineering_Personal/actions/workflows/ci.yml/badge.svg)](https://github.com/khoadangtran141006-svg/SoftwareEngineering_Personal/actions/workflows/ci.yml)

Ứng dụng web đặt cà phê Bi Kaffee (NestJS, Next.js, PostgreSQL) cho đặt món trực tuyến và vận hành quán. Luồng chính: xem menu → chọn size/topping → giỏ hàng → đăng nhập → thanh toán → xác nhận → lịch sử đơn.

<!-- Demo trực tuyến (điền sau khi triển khai, xem docs/deploy.md): **Demo:** https://... -->

<!-- Ảnh minh họa: thêm ảnh vào docs/images (xem docs/images/README.md), rồi bỏ dấu chú thích bao quanh khối này
## Ảnh minh họa

| Menu | Chi tiết | Giỏ hàng |
|---|---|---|
| ![Menu](docs/images/menu.png) | ![Chi tiết](docs/images/product-detail.png) | ![Giỏ hàng](docs/images/cart.png) |

| Thanh toán (thẻ) | Ví + OTP | Xác nhận |
|---|---|---|
| ![Thẻ](docs/images/payment-card.png) | ![OTP](docs/images/payment-wallet-otp.png) | ![Xác nhận](docs/images/order-confirmation.png) |

| Lịch sử đơn | Quầy pha chế |
|---|---|
| ![Lịch sử](docs/images/order-history.png) | ![Quầy](docs/images/staff-board.png) |
-->

## Tính năng

- Menu, chi tiết sản phẩm, chọn size và topping; giỏ hàng lưu khi tải lại trang và **không cho vượt tồn kho**.
- Đăng ký, đăng nhập (JWT, bcrypt), quên mật khẩu; chặn email gõ sai tên miền phổ biến (ví dụ `gmail.co`).
- Thanh toán mô phỏng: **Ví điện tử** (MoMo, ZaloPay, ShopeePay, xác nhận OTP), **Thẻ ngân hàng** (16–19 chữ số), **QR Code**.
- **Thanh toán idempotent** bằng `Idempotency-Key`: gửi lặp hoặc gửi đồng thời không tạo hai giao dịch.
- **Máy trạng thái đơn hàng** (PENDING → PAID → PREPARING → READY → COMPLETED, cùng PAYMENT_FAILED và CANCELLED).
- **Không bán quá tồn kho** khi đặt đồng thời; khách tự hủy đơn chưa thanh toán, đơn quá hạn tự hủy và hoàn kho.
- Mã khuyến mãi và điểm thưởng.
- **Trang quầy pha chế** (`/staff`) cho barista: nhận đơn, pha xong, giao khách, hủy; tự làm mới. Khách thấy trạng thái đơn tự cập nhật.
- Bảo mật: header an toàn (`helmet`), giới hạn tần suất, mật khẩu băm bcrypt, kiểm tra dữ liệu đầu vào ở backend.

## Kiến trúc

```mermaid
flowchart LR
  FE["Next.js 16<br/>cổng 3000"] -->|"REST/JSON + JWT"| BE["NestJS API<br/>cổng 3001"]
  BE --> DB[("PostgreSQL 16")]
  BE -->|charge| GW["Mock Payment Gateway"]
```

Sơ đồ chi tiết (mô hình dữ liệu, máy trạng thái, luồng thanh toán idempotent, quyết định thiết kế): [docs/architecture.md](docs/architecture.md).

| Thành phần | Công nghệ |
|---|---|
| Frontend | Next.js (React, TypeScript), TailwindCSS, Zustand |
| Backend | NestJS, class-validator, JWT (Passport), bcrypt |
| CSDL | PostgreSQL 16 (TypeORM + Prisma) |
| DevOps | Docker Compose, GitHub Actions |

## Chạy bằng Docker Compose

1. Sao chép `.env.example` thành `.env` ở thư mục gốc. Đổi `DB_PASSWORD` và `JWT_SECRET` thành giá trị riêng.
2. Chạy `docker compose up --build`.
3. Mở giao diện tại `http://localhost:3000`; API tại `http://localhost:3001`.

PostgreSQL được lưu trong volume `brewlite-data`. Backend tự áp dụng migration và nạp dữ liệu sản phẩm mẫu (5 món) khi khởi động.

### Biến môi trường chính

| Biến | Ý nghĩa |
|---|---|
| `DB_PASSWORD`, `JWT_SECRET` | Bắt buộc, tự đặt giá trị riêng |
| `NEXT_PUBLIC_API_URL` | Địa chỉ API cho frontend (mặc định `http://localhost:3001`) |
| `OWNER_EMAIL`, `OWNER_PASSWORD`, `OWNER_NAME` | Tạo OWNER đầu tiên nếu email chưa có tài khoản |
| `RATE_LIMIT_PER_MINUTE`, `AUTH_RATE_LIMIT_PER_MINUTE` | Giới hạn request mỗi phút cho mỗi IP (mặc định 200 và 10 cho đăng nhập/đăng ký/quên mật khẩu) |
| `TRUST_PROXY` | Đặt `1` khi chạy sau reverse proxy để giới hạn tần suất dùng đúng IP |
| `DATABASE_URL`, `DB_SSL` | Kết nối bằng một chuỗi URL (khi không đặt `DB_HOST`) và bật SSL (`DB_SSL=true`) cho PostgreSQL trên máy chủ thật |
| `ORDER_EXPIRY_MINUTES` | Đơn chưa thanh toán tự hủy sau số phút này (mặc định 15, `0` để tắt) |
| `SMTP_*` | Gửi email quên mật khẩu; bắt buộc ở production |

## Chạy để phát triển

Yêu cầu Node.js 22+ và PostgreSQL 16+.

1. Tạo database `brewlite_db`; sao chép `backend/.env.example` thành `backend/.env`, điền thông tin kết nối và đặt `JWT_SECRET` đủ dài.
2. Trong `backend`: `npm ci`, `npm run db:migrate`, `npm run db:seed`, `npm run start:dev`.
3. Trong `frontend`: tạo `.env.local` với `NEXT_PUBLIC_API_URL=http://localhost:3001`, rồi `npm ci`, `npm run dev`.

## API chính

| Endpoint | Chức năng | Xác thực |
|---|---|---|
| `GET /products`, `GET /products/:id` | Menu, chi tiết | Không |
| `POST /auth/register`, `POST /auth/login` | Đăng ký, đăng nhập (trả JWT) | Không |
| `GET /auth/me` | Thông tin tài khoản và điểm thưởng | Bearer |
| `POST /auth/forgot-password`, `POST /auth/reset-password` | Quên và đặt lại mật khẩu | Không |
| `POST /orders` | Tạo đơn (PENDING), giữ chỗ tồn kho | Bearer |
| `GET /orders/me` | Lịch sử đơn của người dùng | Bearer |
| `PATCH /orders/:id/cancel` | Khách hủy đơn chưa thanh toán | Bearer |
| `GET /orders/staff` | Đơn cần pha chế (PAID, PREPARING, READY), cũ nhất trước | Bearer, STAFF |
| `PATCH /orders/:id/status` | Cập nhật trạng thái đơn | Bearer, STAFF |
| `POST /payments` | Thanh toán (header `Idempotency-Key`) | Bearer |
| `GET /promotions/validate?code=&subtotal=` | Xem trước số tiền giảm | Không |

### Quy tắc dữ liệu thanh toán (backend kiểm tra lại, không chỉ frontend)

- **Thẻ ngân hàng:** `cardNumber` gồm 16–19 chữ số.
- **Ví điện tử:** `walletProvider` (MoMo / ZaloPay / ShopeePay), `walletPhone` (số di động Việt Nam 10 số) và `otp` 6 chữ số.
- **QR Code:** `token` mô phỏng.

### Dữ liệu thử

| Mục | Giá trị |
|---|---|
| Mã khuyến mãi | `BREW10` (giảm 10%) |
| Điểm thưởng | 1 điểm cho mỗi 10.000đ sau giảm, cộng khi đơn PAID |
| Thẻ thành công / bị từ chối | `4242424242424242` / `4000000000000002` |
| OTP ví thành công | `123456` (mã khác bị từ chối) |

## Hủy đơn, đơn quá hạn và tài khoản barista

Tồn kho bị trừ ngay khi tạo đơn. Khách hủy được đơn PENDING hoặc PAYMENT_FAILED của mình; đơn chưa thanh toán quá `ORDER_EXPIRY_MINUTES` tự hủy và hoàn kho. Đơn đã PAID cần nhân viên xử lý.

Đặt `OWNER_EMAIL` và `OWNER_PASSWORD` trong `.env` trước khi khởi động để tạo OWNER; OWNER tạo STAFF tại `/staff/staff`. Đăng nhập STAFF hoặc OWNER rồi mở `/staff` (hoặc nút "Mở quầy pha chế" ở trang Profile): đơn mới hiện theo ba cột, bấm **Nhận đơn** → **Pha xong** → **Đã giao khách**; nút **Hủy** hoàn lại tồn kho. Danh sách tự làm mới mỗi 10 giây, và trang Lịch sử của khách tự cập nhật trạng thái mỗi 15 giây. Có thể thao tác bằng API: `PATCH /orders/:id/status` (lệnh mẫu trong [docs/demo-script.md](docs/demo-script.md)); chuyển trạng thái sai bị từ chối với lỗi 400.

## Bảo mật

- `helmet` đặt các header bảo mật; API giới hạn tần suất theo IP (mặc định 200 request/phút, và 10 request/phút cho đăng nhập, đăng ký, quên và đặt lại mật khẩu). Vượt giới hạn trả HTTP 429 kèm thông báo tiếng Việt.
- Mật khẩu băm bcrypt; JWT ký bằng `JWT_SECRET`; `ValidationPipe` bật `whitelist` và `forbidNonWhitelisted`; STAFF và OWNER được xử lý đơn; OWNER quản lý menu, nhân sự, kho và báo cáo.
- Khi triển khai thật: đặt `NODE_ENV=production`, cấu hình SMTP (ở production API quên mật khẩu không trả token trong phản hồi), đặt `FRONTEND_URL` đúng địa chỉ giao diện và `TRUST_PROXY=1` nếu có reverse proxy.

## Cơ sở dữ liệu và migration

- **Prisma** quản lý bảng `products` (migration + seed): `npm run db:migrate`, `npm run db:seed`.
- **TypeORM** quản lý `users`, `orders`, `order_items`, `payments`, `password_reset_tokens` bằng migration trong `backend/src/database/migrations`, tự chạy khi backend khởi động. Không còn dùng `synchronize`.
- Khi sửa entity: viết migration mới (thêm lớp vào `TYPEORM_MIGRATIONS` trong `backend/src/database/typeorm.config.ts`). Test `test/migrations.e2e-spec.ts` thất bại và in ra các câu SQL còn thiếu nếu entity và migration lệch nhau.

## Kiểm thử

```bash
cd backend && npm test && npm run test:e2e && npm run build
cd frontend && npm run build
```

### Chuẩn bị database kiểm thử

Chạy container PostgreSQL riêng cho test:

```bash
docker run --name brewlite-test-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=brewlite_test -p 5433:5432 -d postgres:16
```

Nếu container đã có, khởi động lại bằng docker start brewlite-test-db. Chạy e2e:

```bash
TEST_DB_PORT=5433 TEST_DB_PASSWORD=postgres JWT_SECRET=test-secret npm run test:e2e
```

Trên Windows PowerShell, đặt biến bằng $env:TEN_BIEN="gia tri" rồi chạy npm run test:e2e trong cùng cửa sổ. Test dùng database brewlite_test và xóa sạch schema mỗi lần chạy; không dùng database có dữ liệu thật. Xem thêm [docs/testing.md](docs/testing.md).

`test/business.e2e-spec.ts` là integration test chạy trên **PostgreSQL thật** để chứng minh Task 10 (chặn chuyển trạng thái sai, Idempotency-Key kể cả gửi đồng thời, không vượt tồn kho khi đặt đồng thời, hoàn kho, khuyến mãi và điểm thưởng). Test dùng database riêng `brewlite_test` (cấu hình bằng `TEST_DB_*`) và **xóa sạch schema của database đó mỗi lần chạy**. Chi tiết và ma trận truy vết tiêu chí chấp nhận → kiểm thử: [docs/testing.md](docs/testing.md).

**Đo thời gian phản hồi** (yêu cầu < 500 ms): `node scripts/measure-latency.mjs --markdown` khi hệ thống đang chạy; `test/performance.e2e-spec.ts` kiểm tra tự động trên PostgreSQL thật.

## Tài liệu dự án

| Tài liệu | Nội dung |
|---|---|
| [docs/product-backlog.md](docs/product-backlog.md) | Product Vision, user story, tiêu chí chấp nhận, DoD, backlog phiên bản sau |
| [docs/sprint-plan.md](docs/sprint-plan.md) | Kế hoạch Sprint và tiến độ thực tế theo Git, mẫu Planning và Daily Scrum |
| [docs/burndown.md](docs/burndown.md) | Burndown theo mốc giao và mẫu burndown hằng ngày |
| [docs/retrospective.md](docs/retrospective.md) | Retrospective, phản hồi của người kiểm thử, bài học |
| [docs/architecture.md](docs/architecture.md) | Sơ đồ kiến trúc, ERD, máy trạng thái, luồng thanh toán, quyết định thiết kế |
| [docs/testing.md](docs/testing.md) | Chiến lược kiểm thử và ma trận truy vết |
| [docs/demo-script.md](docs/demo-script.md) | Kịch bản demo và lệnh đo thời gian phản hồi |
| [docs/release-notes.md](docs/release-notes.md) | Tính năng, hạn chế đã biết của v1.0.0 |
| [docs/deploy.md](docs/deploy.md) | Triển khai bản demo trực tuyến (cơ sở dữ liệu, backend, frontend, biến môi trường) |
| [docs/deploy-free.md](docs/deploy-free.md) | Triển khai bản dùng thử trên Neon, Render Free và Vercel |

## Ghi chú

Backend dùng TypeORM cho tài khoản/đơn/thanh toán và Prisma cho bảng sản phẩm; cả hai đều dùng migration (hai ORM là nợ kỹ thuật đã ghi trong backlog). Không đưa `.env`, mật khẩu thật hoặc JWT secret vào Git. Cổng thanh toán là mô phỏng, không trừ tiền thật.

## Bi Kaffee cho vận hành quán

Các trang quản trị hiện có tại `/staff`. Đặt `OWNER_EMAIL`, `OWNER_PASSWORD` và `OWNER_NAME` trong `.env` trước lần khởi động đầu để tạo OWNER. Nếu email đã được dùng bởi tài khoản khác, ứng dụng không tự nâng quyền tài khoản đó; hãy chọn email riêng. OWNER đăng nhập rồi tạo STAFF tại `/staff/staff`. Mật khẩu STAFF tạo mới hoặc đặt lại phải được đổi ở lần đăng nhập tiếp theo. Tài khoản khóa bị từ chối ở mọi API cần JWT ngay cả khi JWT cũ chưa hết hạn.

STAFF dùng `/staff` để xem đơn chờ thu tiền và quầy pha chế, `/staff/counter` để bán khách vãng lai, `/staff/shifts` để mở/đóng ca. OWNER có thêm `/staff/products`, `/staff/ingredients`, `/staff/reports`, `/staff/settings` và `/staff/staff`. API quản trị xác thực vai trò riêng ở backend.

Menu lấy từ PostgreSQL. OWNER quản lý danh mục, món, size/giá, topping, topping áp dụng cho món và mã khuyến mãi. Ảnh JPG/PNG/WebP tối đa 5 MB tải lên mới được lưu trong bảng `menu_images` của PostgreSQL. Compose vẫn giữ volume `brewlite-uploads` để phục vụ ảnh cũ trong `uploads`; URL ảnh ngoài tiếp tục được hỗ trợ. Xem [hướng dẫn triển khai miễn phí](docs/deploy-free.md). Đơn lưu snapshot tên món, size, giá và topping tại thời điểm bán.

Kho nguyên liệu lưu tồn theo đơn vị dùng. Hệ số quy đổi là số đơn vị dùng trên một đơn vị nhập (ví dụ kg → g: 1000). Công thức mặc định cho món và các nguyên liệu mẫu được tạo bằng TypeORM migration; có thể nhập thêm nguyên liệu, phiếu nhập, công thức, kiểm kê và hao hụt trong trang kho. Món thiếu công thức vẫn bán được, không trừ kho và được liệt kê trên dashboard OWNER. Ghi chú ít đường/ít đá không làm thay đổi định lượng chuẩn.

Thanh toán thành công và xác nhận thu tại quầy tự ghi khoản thu. Phiếu nhập tự ghi khoản chi nguyên liệu. Báo cáo lọc ngày/khoảng ngày và xuất CSV; giá vốn dùng đơn giá bình quân gần nhất của nguyên liệu đã nhập. Trang bán tại quầy có phiếu gọi món in khổ 80 mm.

### Migration và kiểm chứng

Khi triển khai, backend chạy Prisma migration trước rồi TypeORM migration khi khởi động. Migration chỉ thêm cột/bảng và giữ nguyên đơn/sản phẩm hiện có. Ảnh mới nằm trong PostgreSQL; sao lưu database và giữ volume `brewlite-uploads` nếu còn ảnh cũ trên filesystem.

```powershell
cd backend
npm.cmd test
npm.cmd run lint
npm.cmd run build
# E2E cần PostgreSQL test riêng, đặt TEST_DB_HOST/PORT/USER/PASSWORD/NAME
npm.cmd run test:e2e
cd ../frontend
npm.cmd run lint
npm.cmd run build
```

`test:e2e` gồm các bài cần PostgreSQL thật. Chỉ cấu hình `TEST_DB_*` trỏ đến database thử nghiệm riêng vì bài migration xóa schema database test trước khi chạy.
