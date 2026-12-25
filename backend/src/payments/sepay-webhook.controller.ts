import { createHmac, timingSafeEqual } from 'node:crypto';
import { Body, Controller, Headers, Post, Req, UnauthorizedException } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { SepayWebhookService } from './sepay-webhook.service.js';

type SepayBody = { id?: string | number; gateway?: string; accountNumber?: string; transferType?: string; content?: string; code?: string; transferAmount?: number | string; description?: string; transactionDate?: string; referenceCode?: string };

@Controller('webhooks/sepay')
export class SepayWebhookController {
  constructor(private readonly sepay: SepayWebhookService) {}

  @Post()
  async receive(@Body() body: SepayBody, @Headers('authorization') authorization: string | undefined, @Headers('x-sepay-signature') signature: string | undefined, @Headers('x-sepay-timestamp') timestamp: string | undefined, @Req() request: RawBodyRequest<Request>) {
    this.authenticate(authorization, signature, timestamp, request.rawBody);
    await this.sepay.receive(body);
    return { success: true };
  }

  private authenticate(authorization: string | undefined, signature: string | undefined, timestamp: string | undefined, rawBody?: Buffer) {
    const apiKey = process.env.SEPAY_WEBHOOK_API_KEY?.trim();
    if (apiKey && authorization?.startsWith('Apikey ') && this.constantTimeEqual(authorization.slice('Apikey '.length), apiKey)) return;
    const secret = process.env.SEPAY_WEBHOOK_SECRET?.trim();
    if (!secret || !signature || !timestamp || !rawBody) throw new UnauthorizedException('Thiếu thông tin xác thực webhook SePay.');
    const timestampNumber = Number(timestamp);
    if (!Number.isSafeInteger(timestampNumber) || Math.abs(Date.now() / 1000 - timestampNumber) > 300) throw new UnauthorizedException('Thời điểm ký webhook SePay không hợp lệ hoặc đã hết hạn.');
    const expected = `sha256=${createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest('hex')}`;
    if (!this.constantTimeEqual(signature, expected)) throw new UnauthorizedException('Chữ ký webhook SePay không hợp lệ.');
  }

  private constantTimeEqual(actual: string, expected: string) {
    const a = Buffer.from(actual); const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
