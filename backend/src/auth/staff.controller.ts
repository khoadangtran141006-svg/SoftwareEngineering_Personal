import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsString, Matches } from 'class-validator';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import type { Request } from 'express';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { User } from '../users/entities/user.entity.js';

class CreateStaffDto {
  @IsString() name!: string;
  @IsString() @Matches(/^[A-Za-z0-9_-]{3,24}$/) staffCode!: string;
  @IsString() @Matches(/^\d{6}$/) pin!: string;
}
class UpdateStaffDto {
  @IsString() name!: string;
  @IsString() @Matches(/^[A-Za-z0-9_-]{3,24}$/) staffCode!: string;
}
class ResetStaffPinDto { @IsString() @Matches(/^\d{6}$/) pin!: string; }

@Controller('admin/staff')
@UseGuards(JwtAuthGuard)
export class StaffController {
  constructor(@InjectRepository(User) private readonly users: Repository<User>, private readonly db: DataSource) {}
  private owner(req: Request & { user: { id: number; role: string } }) {
    if (req.user.role !== 'OWNER') throw new ForbiddenException('Chỉ OWNER được quản lý nhân viên');
  }

  @Get()
  async list(@Req() req: Request & { user: { id: number; role: string } }) {
    this.owner(req);
    const users=await this.users.find({ where: { role: 'STAFF' }, order: { id: 'ASC' } });
    if(!users.length)return [];
    const shifts=await this.db.query(`SELECT DISTINCT ON ("staffId") "staffId",id,opened_at,closed_at FROM register_shifts WHERE "staffId"=ANY($1::int[]) ORDER BY "staffId",id DESC`,[users.map(user=>user.id)]);
    const latest=new Map((shifts as Array<{staffId:number;id:number;opened_at:string;closed_at:string|null}>).map(shift=>[Number(shift.staffId),shift]));
    return users.map(user=>{const shift=latest.get(user.id);return {...this.safe(user),shiftStatus:!shift?'NO_SHIFT':shift.closed_at?'CLOSED':'OPEN',shiftOpenedAt:shift?.opened_at??null};});
  }

  @Post()
  async create(@Req() req: Request & { user: { id: number; role: string } }, @Body() body: CreateStaffDto) {
    this.owner(req);
    const staffCode = body.staffCode.trim().toUpperCase();
    if (await this.users.findOne({ where: { staffCode } })) throw new BadRequestException('Mã nhân viên đã được sử dụng');
    const staff = this.users.create({
      name: body.name.trim(), email: null, passwordHash: await bcrypt.hash(randomBytes(32).toString('hex'), 10),
      role: 'STAFF', staffCode, pinHash: await bcrypt.hash(body.pin, 10), mustChangePassword: false, mustChangePin: true,
    });
    const saved = await this.users.save(staff);
    await this.audit(req.user, 'CREATE', 'STAFF', String(saved.id), { staffCode });
    return this.safe(saved);
  }

  @Patch(':id')
  async update(@Req() req: Request & { user: { id: number; role: string } }, @Param('id', ParseIntPipe) id: number, @Body() body: UpdateStaffDto) {
    this.owner(req);
    const staff = await this.staff(id);
    const staffCode = body.staffCode.trim().toUpperCase();
    const duplicate = await this.users.findOne({ where: { staffCode } });
    if (duplicate && duplicate.id !== id) throw new BadRequestException('Mã nhân viên đã được sử dụng');
    staff.name = body.name.trim();
    staff.staffCode = staffCode;
    const saved = await this.users.save(staff);
    await this.audit(req.user, 'UPDATE', 'STAFF', String(id), { name: staff.name, staffCode });
    return this.safe(saved);
  }

  @Post(':id/reset-pin')
  async resetPin(@Req() req: Request & { user: { id: number; role: string } }, @Param('id', ParseIntPipe) id: number, @Body() body: ResetStaffPinDto) {
    this.owner(req);
    const staff = await this.staff(id);
    staff.pinHash = await bcrypt.hash(body.pin, 10);
    staff.mustChangePin = true;
    staff.failedPinAttempts = 0;
    staff.pinLockedUntil = null;
    await this.users.save(staff);
    await this.audit(req.user, 'RESET_PIN', 'STAFF', String(id), {});
    return { message: 'Đã đặt lại PIN; nhân viên phải đổi PIN khi đăng nhập.' };
  }

  @Patch(':id/lock')
  async lock(@Req() req: Request & { user: { id: number; role: string } }, @Param('id', ParseIntPipe) id: number) {
    this.owner(req);
    const staff = await this.staff(id);
    staff.isActive = false;
    const saved = await this.users.save(staff);
    await this.audit(req.user, 'LOCK', 'STAFF', String(id), {});
    return this.safe(saved);
  }

  @Patch(':id/unlock')
  async unlock(@Req() req: Request & { user: { id: number; role: string } }, @Param('id', ParseIntPipe) id: number) {
    this.owner(req);
    const staff = await this.staff(id);
    staff.isActive = true;
    staff.pinLockedUntil = null;
    staff.failedPinAttempts = 0;
    const saved = await this.users.save(staff);
    await this.audit(req.user, 'UNLOCK', 'STAFF', String(id), {});
    return this.safe(saved);
  }

  private async staff(id: number) {
    const staff = await this.users.findOne({ where: { id, role: 'STAFF' } });
    if (!staff) throw new NotFoundException('Không tìm thấy nhân viên');
    return staff;
  }
  private safe({ passwordHash: _passwordHash, pinHash: _pinHash, ...user }: User) { return user; }
  private async audit(actor: { id: number }, action: string, entity: string, entityId: string, details: unknown) {
    await this.db.query('INSERT INTO audit_logs("actorId",action,entity,"entityId",details) VALUES($1,$2,$3,$4,$5)', [actor.id, action, entity, entityId, JSON.stringify(details)]);
  }
}
