import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class PromotionsService {
  constructor(@Optional() private readonly db?: DataSource) {}
  async discount(code: string | undefined, subtotal: number) {
    if (!code) return 0;
    if (!this.db) throw new BadRequestException('Mã khuyến mãi không khả dụng');
    const promo = (await this.db.query(`SELECT discount_percent,discount_amount FROM promotions WHERE upper(code)=upper($1) AND is_active AND deleted_at IS NULL AND (starts_at IS NULL OR starts_at<=now()) AND (ends_at IS NULL OR ends_at>=now())`,[code.trim()]))[0];
    if (!promo) throw new BadRequestException('Mã khuyến mãi không hợp lệ');
    return Math.min(subtotal, Math.floor(subtotal * Number(promo.discount_percent) / 100) + Number(promo.discount_amount));
  }

  loyaltyPoints(paidTotal: number) {
    return Math.floor(paidTotal / 10000);
  }
}
