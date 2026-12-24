import { createHash, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InventoryService } from '../inventory/inventory.service.js';
import { Order } from '../orders/entities/order.entity.js';
import { OrderStatus } from '../orders/order-status.enum.js';
import { PromotionsService } from '../promotions/promotions.service.js';
import { User } from '../users/entities/user.entity.js';
import { Payment } from './entities/payment.entity.js';

type SepayPayload = {
  id?: string | number;
  gateway?: string;
  accountNumber?: string;
  transferType?: string;
  content?: string;
  code?: string;
  transferAmount?: number | string;
  description?: string;
  transactionDate?: string;
  referenceCode?: string;
};

@Injectable()
export class SepayWebhookService {
  constructor(private readonly db: DataSource, private readonly inventory: InventoryService, private readonly promotions: PromotionsService) {}

  async receive(payload: SepayPayload) {
    const rawId = payload.id === undefined || payload.id === null ? '' : String(payload.id).trim();
    const transactionId = !rawId ? `missing-${randomUUID()}` : rawId.length <= 120 ? rawId : `invalid-${createHash('sha256').update(rawId).digest('hex')}`;
    const amountValue = Number(payload.transferAmount);
    const amount = Number.isSafeInteger(amountValue) && amountValue > 0 ? amountValue : null;
    const transactionDate = payload.transactionDate ? new Date(payload.transactionDate) : null;
    const recordedDate = transactionDate && !Number.isNaN(transactionDate.getTime()) ? transactionDate : null;
    const configuredAccount = (process.env.BANK_ACCOUNT ?? '').replace(/\D/g, '');

    await this.db.transaction(async (manager) => {
      const inserted = await manager.query(
        `INSERT INTO sepay_transactions(transaction_id,gateway,account_number,transfer_type,content,reference_code,transfer_amount,description,transaction_date,payload,outcome)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,'RECEIVED') ON CONFLICT(transaction_id) DO NOTHING RETURNING id`,
        [transactionId, String(payload.gateway ?? '').slice(0, 80) || null, String(payload.accountNumber ?? '').slice(0, 80) || null, String(payload.transferType ?? '').slice(0, 12) || null, String(payload.content ?? ''), String(payload.referenceCode ?? '').slice(0, 120) || null, amount, String(payload.description ?? ''), recordedDate, JSON.stringify(payload)],
      );
      if (!inserted.length) return;
      const mark = async (outcome: string, orderId: number | null = null) => manager.query('UPDATE sepay_transactions SET outcome=$2,order_id=$3 WHERE transaction_id=$1', [transactionId, outcome, orderId]);
      if (!rawId || rawId.length > 120) return mark('INVALID_TRANSACTION_ID');
      if (!configuredAccount || String(payload.accountNumber ?? '').replace(/\D/g, '') !== configuredAccount) return mark('INVALID_ACCOUNT');
      if (String(payload.transferType ?? '').toLowerCase() !== 'in') return mark('NOT_INCOMING');
      if (amount === null) return mark('INVALID_AMOUNT');
      const refs = new Set([String(payload.code ?? ''), String(payload.content ?? '')].flatMap((value) => value.toUpperCase().match(/BI\d+/g) ?? []));
      if (!refs.size) return mark('REFERENCE_NOT_FOUND');
      if (refs.size > 1) return mark('AMBIGUOUS_REFERENCE');
      const reference = [...refs][0];
      const order = await manager.findOne(Order, { where: { paymentReference: reference }, lock: { mode: 'pessimistic_write' } });
      if (!order) return mark('ORDER_NOT_FOUND');
      if (order.status === OrderStatus.CANCELLED) return mark('ORDER_CANCELLED', order.id);
      if (order.status === OrderStatus.PAID) return mark('ORDER_ALREADY_PAID', order.id);
      if (order.status !== OrderStatus.PENDING) return mark('ORDER_NOT_PENDING', order.id);
      const expiryMinutes = Number(process.env.ORDER_EXPIRY_MINUTES ?? 15);
      const [expiration]: Array<{ expired: boolean }> = await manager.query(
        `SELECT "createdAt" + ($2::double precision * INTERVAL '1 minute') <= CURRENT_TIMESTAMP AS expired
         FROM orders WHERE id=$1`,
        [order.id, expiryMinutes],
      );
      if (expiration.expired) {
        order.status = OrderStatus.CANCELLED;
        await manager.save(Order, order);
        await this.inventory.releaseOrder(manager, order.id);
        return mark('ORDER_EXPIRED', order.id);
      }
      if (amount !== order.total) return mark(amount < order.total ? 'AMOUNT_UNDER' : 'AMOUNT_OVER', order.id);
      order.status = OrderStatus.PAID;
      order.paymentMethod = 'VietQR MBBank';
      await manager.save(Order, order);
      if (order.userId) await manager.increment(User, { id: order.userId }, 'loyaltyPoints', this.promotions.loyaltyPoints(order.total));
      const paymentKey = `sepay-${createHash('sha256').update(transactionId).digest('hex')}`;
      await manager.save(Payment, manager.create(Payment, { idempotencyKey: paymentKey, orderId: order.id, method: 'VietQR MBBank', status: 'SUCCEEDED', amount: order.total }));
      await manager.query(`INSERT INTO cash_entries(direction,category,amount,description,"paymentMethod",order_id) VALUES('IN','ORDER',$1,$2,$3,$4)`, [order.total, `Thu đơn ${order.orderCode}`, 'VietQR MBBank', order.id]);
      await manager.query(`INSERT INTO sheet_sync_outbox(event_type,payload) VALUES('ORDER_PAID',$1::jsonb)`, [JSON.stringify({ orderId: order.id, orderCode: order.orderCode, paidAt: new Date().toISOString(), channel: order.salesChannel, paymentMethod: order.paymentMethod, total: order.total })]);
      await mark('PAID', order.id);
    });
    return { accepted: true };
  }
}
