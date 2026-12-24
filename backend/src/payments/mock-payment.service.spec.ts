import { describe, expect, it } from 'vitest';
import { MockPaymentService } from './mock-payment.service.js';

describe('MockPaymentService', () => {
  const service = new MockPaymentService();

  it('QR Code: token "decline" bị từ chối', async () => {
    expect((await service.charge({ method: 'QR Code', token: 'approved' })).success).toBe(true);
    expect((await service.charge({ method: 'QR Code', token: 'decline' })).success).toBe(false);
  });
});
