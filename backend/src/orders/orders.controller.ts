import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Req, ForbiddenException, UseGuards } from '@nestjs/common';
import type { Request } from 'express';

import { CreateOrderDto } from './dto/create-order.dto.js';
import { ConfirmPaymentDto } from './dto/confirm-payment.dto.js';
import { OrdersService } from './orders.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto.js';
import { DataSource } from 'typeorm';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService, private readonly db: DataSource) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  createOrder(@Body() createOrderDto: CreateOrderDto, @Req() request: Request & { user: { id: number } }) {
    return this.ordersService.createOrder(createOrderDto, request.user.id, { salesChannel: 'ONLINE', staffId: null });
  }

  @UseGuards(JwtAuthGuard)
  @Post('counter')
  async createCounterOrder(@Body() dto: CreateOrderDto, @Req() request: Request & { user: { id: number; role: string } }) {
    await this.assertPermission(request, 'STAFF_SALES');
    return this.ordersService.createOrder(dto, null, { salesChannel: dto.salesChannel ?? 'IN_STORE', staffId: request.user.id });
  }

  @UseGuards(JwtAuthGuard)
  @Get('staff')
  async findActiveForStaff(@Req() request: Request & { user: { id:number; role: string } }) {
    await this.assertPermission(request, 'STAFF_KITCHEN');
    return this.ordersService.findActiveForStaff();
  }

  @UseGuards(JwtAuthGuard)
  @Get('staff/unpaid')
  async findUnpaid(@Req() request: Request & { user: { id:number; role: string } }) {
    await this.assertPermission(request, 'STAFF_SALES');
    return this.ordersService.findUnpaidForStaff();
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/confirm-payment')
  async confirmPayment(@Param('id', ParseIntPipe) id: number, @Body() body: ConfirmPaymentDto, @Req() request: Request & { user: { id:number; role: string } }) {
    await this.assertPermission(request, 'STAFF_SALES');
    return this.ordersService.confirmPayment(id, body.method, request.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  findMine(@Req() request: Request & { user: { id: number } }) {
    return this.ordersService.findMine(request.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/cancel')
  cancelMine(@Param('id', ParseIntPipe) id: number, @Req() request: Request & { user: { id: number } }) {
    return this.ordersService.cancelMine(id, request.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/cancel-counter')
  async cancelCounterOrder(@Param('id', ParseIntPipe) id: number, @Req() request: Request & { user: { id:number; role:string } }) {
    await this.assertPermission(request, 'STAFF_SALES');
    return this.ordersService.cancelPendingByStaff(id, request.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/status')
  async updateStatus(@Param('id', ParseIntPipe) id: number, @Body() body: UpdateOrderStatusDto, @Req() request: Request & { user: { id:number; role: string } }) {
    await this.assertPermission(request, 'STAFF_KITCHEN');
    return this.ordersService.updateStatus(id, body.status, request.user.id);
  }

  private async assertPermission(request: { user: { id:number; role: string } }, permission:string) {
    if (!['STAFF', 'OWNER'].includes(request.user.role)) throw new ForbiddenException('Chỉ nhân viên được thực hiện thao tác này');
    if (request.user.role === 'OWNER') return;
    const rows=await this.db.query('SELECT enabled FROM role_permissions WHERE role=$1 AND permission_key=$2',[request.user.role,permission]);
    if (!rows[0]?.enabled) throw new ForbiddenException('Quyền thao tác này đang bị chủ quán tắt');
  }
}
