import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { QueryFailedError } from 'typeorm';
import { Order } from '../orders/entities/order.entity.js';
import { User } from '../users/entities/user.entity.js';
import { OrderStateService } from '../orders/order-state.service.js';
import { OrderStatus } from '../orders/order-status.enum.js';
import { PromotionsService } from '../promotions/promotions.service.js';
import { CreatePaymentDto, PAYMENT_METHODS } from './dto/create-payment.dto.js';
import { Payment } from './entities/payment.entity.js';
import { MockPaymentService } from './mock-payment.service.js';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    private readonly dataSource: DataSource,
    private readonly mock: MockPaymentService,
    private readonly state: OrderStateService,
    private readonly promotions: PromotionsService,
  ) {}

  async pay(dto: CreatePaymentDto, key: string, userId: number) {
    if (!PAYMENT_METHODS.some((method) => method === dto.method)) throw new BadRequestException('Phương thức thanh toán không được hỗ trợ.');
    if (process.env.NODE_ENV === 'production') throw new ForbiddenException('Thanh toán mô phỏng đã bị tắt trong môi trường thật.');
    if (process.env.MOCK_PAYMENTS !== 'true') throw new ForbiddenException('Thanh toán mô phỏng đang tắt.');
    if (!key || key.length > 100) throw new BadRequestException('Header Idempotency-Key là bắt buộc');
    const previous = await this.payments.findOne({ where: { idempotencyKey: key } });
    if (previous) {
      if (previous.orderId !== dto.orderId) throw new BadRequestException('Idempotency-Key đã được dùng cho đơn hàng khác');
      const existingOrder = await this.orders.findOne({ where: { id: previous.orderId } });
      if (!existingOrder || existingOrder.userId !== userId) throw new ForbiddenException('Bạn không có quyền xem giao dịch này');
      return previous;
    }
    try {
      return await this.dataSource.transaction(async (manager) => {
      // Khóa dòng đơn hàng để hai yêu cầu song song (khác key) không cùng thanh toán một đơn.
      const order = await manager.findOne(Order, {
        where: { id: dto.orderId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
      if (order.userId !== userId) throw new ForbiddenException('Bạn không có quyền thanh toán đơn hàng này');

      // Kiểm tra lại Idempotency-Key SAU KHI giữ khóa đơn: request song song cùng key có thể đã xử lý xong
      // trong lúc ta chờ khóa. Trả kết quả cũ, tuyệt đối không gọi cổng thanh toán lần thứ hai.
      const processed = await manager.findOne(Payment, { where: { idempotencyKey: key } });
      if (processed) {
        if (processed.orderId !== dto.orderId) throw new BadRequestException('Idempotency-Key đã được dùng cho đơn hàng khác');
        return processed;
      }

      if (order.status !== OrderStatus.PENDING && order.status !== OrderStatus.PAYMENT_FAILED) {
        throw new BadRequestException('Đơn hàng không ở trạng thái chờ thanh toán');
      }
      if (order.status === OrderStatus.PAYMENT_FAILED) {
        this.state.assertTransition(OrderStatus.PAYMENT_FAILED, OrderStatus.PENDING);
        order.status = OrderStatus.PENDING;
      }
      const charge = await this.mock.charge({
        method: dto.method,
        token: dto.token,
        cardNumber: dto.cardNumber,
        otp: dto.otp,
      });
      const nextStatus = charge.success ? OrderStatus.PAID : OrderStatus.PAYMENT_FAILED;
      this.state.assertTransition(order.status as OrderStatus, nextStatus);
      order.status = nextStatus;
      if (charge.success) order.paymentMethod = dto.method;
      await manager.save(order);
      if (charge.success) {
        await manager.increment(User, { id: userId }, 'loyaltyPoints', this.promotions.loyaltyPoints(order.total));
        if (typeof manager.query === 'function') await manager.query(`INSERT INTO cash_entries(direction,category,amount,description,"paymentMethod",order_id) VALUES('IN','ORDER',$1,$2,$3,$4)`,[order.total,`Thu đơn ${order.orderCode}`,dto.method,order.id]);
      }
      return manager.save(Payment, manager.create(Payment, {
        idempotencyKey: key,
        orderId: order.id,
        method: dto.method,
        status: charge.success ? 'SUCCEEDED' : 'FAILED',
        amount: order.total,
      }));
      });
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const duplicate = await this.payments.findOne({ where: { idempotencyKey: key } });
        if (duplicate && duplicate.orderId !== dto.orderId) {
          throw new BadRequestException('Idempotency-Key đã được dùng cho đơn hàng khác');
        }
        if (duplicate && duplicate.orderId === dto.orderId) {
          const existingOrder = await this.orders.findOne({ where: { id: duplicate.orderId } });
          if (existingOrder?.userId === userId) return duplicate;
          throw new ForbiddenException('Bạn không có quyền xem giao dịch này');
        }
      }
      throw error;
    }
  }

  assertVietQrConfigured() {
    const missing = ['BANK_ACCOUNT', 'BANK_ACCOUNT_NAME'].filter((key) => !process.env[key]?.trim());
    if (missing.length) throw new BadRequestException(`Chưa cấu hình ${missing.join(' và ')} trong môi trường backend.`);
    if ((process.env.BANK_ID ?? 'MB').toUpperCase() !== 'MB') throw new BadRequestException('BANK_ID phải là MB cho VietQR MBBank.');
  }

  async getOrderQr(orderId: number, userId: number) {
    this.assertVietQrConfigured();
    const order = await this.orders.findOne({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng.');
    if (order.userId !== userId && order.staffId !== userId) throw new ForbiddenException('Bạn không có quyền xem mã QR của đơn này.');
    const expiryMinutes = Number(process.env.ORDER_EXPIRY_MINUTES ?? 15);
    const [expiration]: Array<{ status: OrderStatus; expiresAt: Date; expired: boolean }> = await this.dataSource.query(
      `SELECT status,
              "createdAt" + ($2::double precision * INTERVAL '1 minute') AS "expiresAt",
              "createdAt" + ($2::double precision * INTERVAL '1 minute') <= CURRENT_TIMESTAMP AS expired
       FROM orders WHERE id=$1`,
      [orderId, expiryMinutes],
    );
    if (!expiration) throw new NotFoundException('Không tìm thấy đơn hàng.');
    const expiresAt = expiration.expiresAt;
    const expired = expiration.status === OrderStatus.PENDING && expiration.expired;
    const bankId = (process.env.BANK_ID ?? 'MB').toUpperCase();
    const account = process.env.BANK_ACCOUNT!.trim();
    const accountName = process.env.BANK_ACCOUNT_NAME!.trim();
    const qrUrl = expiration.status === OrderStatus.PENDING && !expired
      ? `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(account)}-compact2.png?amount=${order.total}&addInfo=${encodeURIComponent(order.paymentReference ?? `BI${order.id}`)}&accountName=${encodeURIComponent(accountName)}`
      : null;
    return { id: order.id, orderCode: order.orderCode, status: expired ? 'EXPIRED' : expiration.status, total: order.total, paymentReference: order.paymentReference, expiresAt, expired, qrUrl };
  }

}
