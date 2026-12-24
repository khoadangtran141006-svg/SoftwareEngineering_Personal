import {
  ArrayMinSize,
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsPositive,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateOrderItemDto {
  @IsInt()
  @IsPositive()
  productId: number;

  @IsNotEmpty()
  @IsIn(['S', 'M', 'L'])
  size: string;

  @IsInt()
  @IsPositive()
  @Max(20)
  quantity: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  toppings?: string[];
}

export class CreateOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];

  @IsOptional()
  @IsString()
  promotionCode?: string;

  @IsOptional()
  @IsIn(['IN_STORE', 'GRABFOOD', 'SHOPEEFOOD'])
  salesChannel?: 'IN_STORE' | 'GRABFOOD' | 'SHOPEEFOOD';
}
