import { Body, Controller, ForbiddenException, Headers, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreatePaymentDto } from './dto/create-payment.dto.js';
import { PaymentsService } from './payments.service.js';

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post()
  pay(@Body() body: CreatePaymentDto, @Headers('idempotency-key') key: string | undefined, @Req() request: Request & { user: { id: number } }) {
    if (process.env.NODE_ENV === 'production' && process.env.MOCK_PAYMENTS !== 'true') {
      throw new ForbiddenException('Thanh toán mô phỏng đã tắt. Vui lòng thanh toán tại quầy.');
    }
    return this.payments.pay(body, key ?? '', request.user.id);
  }
}
