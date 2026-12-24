import { Injectable } from '@nestjs/common';

export type ChargeInput = {
  method: 'QR Code';
  token?: string;
};

@Injectable()
export class MockPaymentService {
  async charge(input: ChargeInput) {
    await Promise.resolve();
    return { success: !!input.token && input.token !== 'decline', reference: `MOCK-${Date.now()}` };
  }
}
