import { Body, Controller, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Req, UseGuards, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsEmail, IsString, MinLength } from 'class-validator';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { DataSource } from 'typeorm';
import type { Request } from 'express';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { User } from '../users/entities/user.entity.js';

class CreateStaffDto { @IsString() name!: string; @IsEmail() email!: string; @IsString() @MinLength(10) password!: string; }
class UpdateStaffDto { @IsString() name!: string; }
class ResetStaffPasswordDto { @IsString() @MinLength(10) password!: string; }

@Controller('admin/staff')
@UseGuards(JwtAuthGuard)
export class StaffController {
  constructor(@InjectRepository(User) private readonly users: Repository<User>, private readonly db:DataSource) {}
  private owner(req: Request & { user: { id:number; role: string } }) { if (req.user.role !== 'OWNER') throw new ForbiddenException('Chá»‰ OWNER Ä‘Æ°á»£c quáº£n lÃ½ nhÃ¢n viÃªn'); }

  @Get() async list(@Req() req: Request & { user: { id:number; role: string } }) {
    this.owner(req);
    return (await this.users.find({ where: { role: 'STAFF' }, order: { id: 'ASC' } })).map(({ passwordHash: _passwordHash, ...u }) => u);
  }
  @Post() async create(@Req() req: Request & { user: { id:number; role: string } }, @Body() body: CreateStaffDto) {
    this.owner(req);
    const email = body.email.trim().toLowerCase();
    if (await this.users.findOne({ where: { email } })) throw new BadRequestException('Email Ä‘Ã£ Ä‘Æ°á»£c sá»­ dá»¥ng');
    const staff = this.users.create({ name: body.name.trim(), email, passwordHash: await bcrypt.hash(body.password, 10), role: 'STAFF', mustChangePassword: true });
    const { passwordHash: _passwordHash, ...safe } = await this.users.save(staff); await this.audit(req.user,'CREATE','STAFF',String(safe.id),{email}); return safe;
  }
  @Patch(':id') async update(@Req() req: Request & { user: { id:number; role: string } }, @Param('id', ParseIntPipe) id: number, @Body() body: UpdateStaffDto) {
    this.owner(req); const staff = await this.staff(id); staff.name = body.name.trim(); const saved=await this.users.save(staff); await this.audit(req.user,'UPDATE','STAFF',String(id),{name:staff.name}); return this.safe(saved);
  }
  @Post(':id/reset-password') async reset(@Req() req: Request & { user: { id:number; role: string } }, @Param('id', ParseIntPipe) id: number, @Body() body: ResetStaffPasswordDto) {
    this.owner(req); const staff = await this.staff(id); staff.passwordHash = await bcrypt.hash(body.password, 10); staff.mustChangePassword = true; await this.users.save(staff); await this.audit(req.user,'RESET_PASSWORD','STAFF',String(id),{}); return { message: 'ÄÃ£ Ä‘áº·t láº¡i máº­t kháº©u; nhÃ¢n viÃªn pháº£i Ä‘á»•i khi Ä‘Äƒng nháº­p.' };
  }
  @Patch(':id/lock') async lock(@Req() req: Request & { user: { id:number; role: string } }, @Param('id', ParseIntPipe) id: number) {
    this.owner(req); const staff = await this.staff(id); staff.isActive = false; const saved=await this.users.save(staff); await this.audit(req.user,'LOCK','STAFF',String(id),{}); return this.safe(saved);
  }
  @Patch(':id/unlock') async unlock(@Req() req: Request & { user: { id:number; role: string } }, @Param('id', ParseIntPipe) id: number) {
    this.owner(req); const staff = await this.staff(id); staff.isActive = true; const saved=await this.users.save(staff); await this.audit(req.user,'UNLOCK','STAFF',String(id),{}); return this.safe(saved);
  }
  private async staff(id: number) { const staff = await this.users.findOne({ where: { id, role: 'STAFF' } }); if (!staff) throw new NotFoundException('KhÃ´ng tÃ¬m tháº¥y nhÃ¢n viÃªn'); return staff; }
  private safe({ passwordHash: _passwordHash, ...user }: User) { return user; }
  private async audit(actor:{id:number},action:string,entity:string,entityId:string,details:unknown){await this.db.query('INSERT INTO audit_logs("actorId",action,entity,"entityId",details) VALUES($1,$2,$3,$4,$5)',[actor.id,action,entity,entityId,JSON.stringify(details)]);}
}


