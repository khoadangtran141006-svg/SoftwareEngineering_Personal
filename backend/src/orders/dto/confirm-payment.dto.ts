import { IsIn } from 'class-validator';

export class ConfirmPaymentDto {
  @IsIn(['Tiền mặt', 'Chuyển khoản'])
  method!: 'Tiền mặt' | 'Chuyển khoản';
}
