import { BadRequestException } from '@nestjs/common';
import { PromotionsService } from './promotions.service.js';

describe('PromotionsService', () => {
  const promotions = new PromotionsService({ query: vi.fn().mockResolvedValue([{ discount_percent: 10, discount_amount: 0 }]) } as never);

  it('applies the discount configured in the database', async () => {
    await expect(promotions.discount('brew10', 50000)).resolves.toBe(5000);
  });

  it('rejects unknown promotion codes', async () => {
    const service = new PromotionsService({ query: vi.fn().mockResolvedValue([]) } as never);
    await expect(service.discount('NOT-A-CODE', 50000)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('awards one point per 10,000 VND paid', () => {
    expect(promotions.loyaltyPoints(59000)).toBe(5);
  });
});
