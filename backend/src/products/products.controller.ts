import { Body, Controller, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { SaveProductDto } from './dto/save-product.dto.js';
import { ProductsService } from './products.service.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findAll() {
    return this.productsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.findOne(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Body() body: SaveProductDto, @Req() req: { user: { role: string } }) {
    if (req.user.role !== 'STAFF') throw new ForbiddenException('Chỉ nhân viên mới được sửa menu');
    return this.productsService.create(body);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() body: SaveProductDto, @Req() req: { user: { role: string } }) {
    if (req.user.role !== 'STAFF') throw new ForbiddenException('Chỉ nhân viên mới được sửa menu');
    return this.productsService.update(id, body);
  }
}
