# Đồng bộ đơn Bi Kaffee sang Google Sheets

Tính năng gửi sự kiện đơn hàng một chiều từ PostgreSQL sang Google Apps Script. Giao dịch bán hàng không gọi Google trực tiếp: sự kiện được ghi vào hàng đợi cùng giao dịch trong database, sau đó worker gửi lại khi mạng hoặc Google hoạt động trở lại.

## Cấu hình

1. Tạo một Google Sheet và mở **Extensions → Apps Script**.
2. Dán đoạn script dưới đây, thay `SHARED_SECRET` bằng chuỗi ngẫu nhiên dài.
3. Chọn **Deploy → New deployment → Web app**, đặt quyền thực thi là tài khoản của bạn và quyền truy cập theo chính sách triển khai của quán. Sao chép URL `/exec`.
4. Đặt `GOOGLE_SHEETS_WEBHOOK_URL` và `GOOGLE_SHEETS_WEBHOOK_SECRET` trong môi trường backend. Khởi động lại backend. Mỗi 15 giây worker sẽ thử các sự kiện đang chờ.
5. Chạy một đơn thử rồi kiểm tra các tab `Orders` và `SyncLog`. Nếu có lỗi, backend lưu lần thử tiếp theo và nội dung lỗi gần nhất trong `sheet_sync_outbox`.

```javascript
const SHARED_SECRET = 'replace-with-a-long-random-secret';

function doPost(e) {
  const body = JSON.parse(e.postData.contents || '{}');
  if (body.secret !== SHARED_SECRET) return json_({ ok: false, error: 'unauthorized' });
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const book = SpreadsheetApp.getActiveSpreadsheet();
    const log = book.getSheetByName('SyncLog') || book.insertSheet('SyncLog');
    if (log.getLastRow() === 0) log.appendRow(['event_id', 'received_at']);
    const ids = log.getLastRow() > 1 ? log.getRange(2, 1, log.getLastRow() - 1, 1).getDisplayValues().flat() : [];
    if (ids.includes(String(body.eventId))) return json_({ ok: true, duplicate: true });
    const sheet = book.getSheetByName('Orders') || book.insertSheet('Orders');
    if (sheet.getLastRow() === 0) sheet.appendRow(['Mã đơn', 'Sự kiện', 'Thời gian', 'Kênh', 'Thanh toán', 'Tổng VND', 'Món']);
    const d = body.data || {};
    const safe = (v) => String(v ?? '').replace(/^[=+\-@]/, "'\u0024&");
    sheet.appendRow([safe(d.orderCode), safe(body.event), safe(d.paidAt || d.createdAt), safe(d.channel || d.salesChannel), safe(d.paymentMethod), Number(d.total || 0), safe((d.items || []).map(x => `${x.name} ${x.size || ''} x${x.quantity}`).join(', '))]);
    log.appendRow([String(body.eventId), new Date()]);
    return json_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
```

Lỗi Sheets không thể thay đổi trạng thái đơn hay rollback giao dịch bán. Worker retry theo backoff tối đa một lần mỗi giờ cho từng sự kiện. Secret được gửi trong HTTPS POST body; không đặt webhook URL qua HTTP khi chạy thật.
