import { Body, Controller, ForbiddenException, Get, Headers, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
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
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException('Thanh toán mô phỏng đã bị tắt trong môi trường thật.');
    }
    return this.payments.pay(body, key ?? '', request.user.id);
  }
}

@Controller('payments/vietqr')
export class VietQrController {
  constructor(private readonly payments: PaymentsService) {}

  @Get('config')
  config() {
    this.payments.assertVietQrConfigured();
    const sepayConfigured = Boolean(process.env.SEPAY_WEBHOOK_API_KEY?.trim() || process.env.SEPAY_WEBHOOK_SECRET?.trim());
    return { configured: true, sepayConfigured };
  }

  @UseGuards(JwtAuthGuard)
  @Get('orders/:id')
  orderQr(@Param('id', ParseIntPipe) id: number, @Req() request: Request & { user: { id: number } }) {
    return this.payments.getOrderQr(id, request.user.id);
  }
}
