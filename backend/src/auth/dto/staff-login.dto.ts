import { IsString, Matches } from 'class-validator';

export class StaffLoginDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{3,24}$/)
  staffCode!: string;

  @IsString()
  @Matches(/^\d{6}$/)
  pin!: string;
}
