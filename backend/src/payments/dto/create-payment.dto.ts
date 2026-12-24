import { IsIn, IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

export const PAYMENT_METHODS = ['QR Code'] as const;

export class CreatePaymentDto {
  @IsInt()
  @Min(1)
  orderId!: number;

  @IsString()
  @IsIn([...PAYMENT_METHODS])
  method!: (typeof PAYMENT_METHODS)[number];

  /** QR Code: token mô phỏng. */
  @IsString()
  @IsNotEmpty()
  token!: string;
}
