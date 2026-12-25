import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Order } from '../orders/entities/order.entity.js';
import { User } from '../users/entities/user.entity.js';
import { PromotionsModule } from '../promotions/promotions.module.js';
import { InventoryModule } from '../inventory/inventory.module.js';
import { OrderStateService } from '../orders/order-state.service.js';
import { Payment } from './entities/payment.entity.js';
import { PaymentsController, VietQrController } from './payments.controller.js';
import { SepayWebhookController } from './sepay-webhook.controller.js';
import { SepayWebhookService } from './sepay-webhook.service.js';
import { PaymentsService } from './payments.service.js';
import { MockPaymentService } from './mock-payment.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Payment, Order, User]), PromotionsModule, InventoryModule],
  controllers: [PaymentsController, VietQrController, SepayWebhookController],
  providers: [PaymentsService, MockPaymentService, OrderStateService, SepayWebhookService],
})
export class PaymentsModule {}
