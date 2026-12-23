import { IsInt, IsNotEmpty, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

export class SaveProductDto {
  @IsString() @IsNotEmpty() @MaxLength(120)
  name!: string;

  @IsString() @IsNotEmpty() @MaxLength(50)
  category!: string;

  @IsInt() @Min(1000) @Max(10_000_000)
  price!: number;

  @IsInt() @Min(0) @Max(100_000)
  stock!: number;

  @Matches(/^(https:\/\/images\.unsplash\.com\/|\/images\/)/, { message: 'Ảnh phải bắt đầu bằng /images/ hoặc https://images.unsplash.com/' })
  imageUrl!: string;
}
