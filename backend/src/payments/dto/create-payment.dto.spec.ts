import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreatePaymentDto } from './create-payment.dto.js';

const errorsOf = async (body: Record<string, unknown>) =>
  (await validate(plainToInstance(CreatePaymentDto, { orderId: 1, ...body }))).map((e) => e.property);

describe('CreatePaymentDto', () => {
  it('QR Code vẫn cần token', async () => {
    expect(await errorsOf({ method: 'QR Code', token: 'approved' })).toEqual([]);
    expect(await errorsOf({ method: 'QR Code' })).toContain('token');
  });

  it('từ chối các phương thức không phải VietQR', async () => {
    for (const method of ['Tiền mặt', 'Thẻ ngân hàng', 'Ví điện tử']) {
      expect(await errorsOf({ method, token: 'x' })).toContain('method');
    }
  });
});
