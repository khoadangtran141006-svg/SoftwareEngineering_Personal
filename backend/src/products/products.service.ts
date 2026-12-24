import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SaveProductDto } from './dto/save-product.dto.js';
import { ProductResponseDto } from './dto/product-response.dto.js';
import { DataSource } from 'typeorm';
import { Optional } from '@nestjs/common';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService, @Optional() private readonly db?: DataSource) {}

  /**
   * Lấy danh sách sản phẩm, sắp xếp theo ID tăng dần.
   */
  async findAll() {
    if (!this.db) return (await this.prisma.product.findMany({where:{deletedAt:null},orderBy:{id:'asc'}})).map(product=>ProductResponseDto.from(product));
    const products = await this.db.query(`SELECT p.*, c.name "categoryName", CASE WHEN EXISTS(SELECT 1 FROM recipes r WHERE r."productId"=p.id AND r.is_active) THEN COALESCE((SELECT min(floor(i.stock/ri.quantity))::int FROM recipes r JOIN recipe_items ri ON ri."recipeId"=r.id JOIN ingredients i ON i.id=ri."ingredientId" WHERE r."productId"=p.id AND r.is_active),0) ELSE 999999 END stock, COALESCE((SELECT json_agg(json_build_object('code',s.code,'name',s.name,'price',s.price) ORDER BY s.id) FROM product_sizes s WHERE s."productId"=p.id AND s.is_active),'[]') sizes, COALESCE((SELECT json_agg(json_build_object('id',t.id,'name',t.name,'price',t.price) ORDER BY t.id) FROM product_toppings pt JOIN toppings t ON t.id=pt."toppingId" WHERE pt."productId"=p.id AND t.is_active AND t.deleted_at IS NULL),'[]') toppings FROM products p LEFT JOIN categories c ON c.id=p."categoryId" WHERE p."isActive"=true AND p.deleted_at IS NULL AND (p."categoryId" IS NULL OR c.is_active=true) ORDER BY p.id`);
    return products;
  }

  /**
   * Lấy thông tin chi tiết của một sản phẩm theo ID.
   */
  async findOne(id: number) {
    if (!this.db) { const product=await this.prisma.product.findUnique({where:{id}}); if(!product) throw new NotFoundException('Không tìm thấy sản phẩm'); return ProductResponseDto.from(product); }
    const product = (await this.db.query(`SELECT p.*,c.name "categoryName",CASE WHEN EXISTS(SELECT 1 FROM recipes r WHERE r."productId"=p.id AND r.is_active) THEN COALESCE((SELECT min(floor(i.stock/ri.quantity))::int FROM recipes r JOIN recipe_items ri ON ri."recipeId"=r.id JOIN ingredients i ON i.id=ri."ingredientId" WHERE r."productId"=p.id AND r.is_active),0) ELSE 999999 END stock,COALESCE((SELECT json_agg(json_build_object('code',s.code,'name',s.name,'price',s.price) ORDER BY s.id) FROM product_sizes s WHERE s."productId"=p.id AND s.is_active),'[]') sizes,COALESCE((SELECT json_agg(json_build_object('id',t.id,'name',t.name,'price',t.price) ORDER BY t.id) FROM product_toppings pt JOIN toppings t ON t.id=pt."toppingId" WHERE pt."productId"=p.id AND t.is_active AND t.deleted_at IS NULL),'[]') toppings FROM products p LEFT JOIN categories c ON c.id=p."categoryId" WHERE p.id=$1 AND p."isActive"=true AND p.deleted_at IS NULL AND (p."categoryId" IS NULL OR c.is_active=true)`, [id]))[0];

    if (!product) {
      throw new NotFoundException('Không tìm thấy sản phẩm');
    }

    return product;
  }

  async create(data: SaveProductDto) {
    return ProductResponseDto.from(await this.prisma.product.create({ data }));
  }

  async update(id: number, data: SaveProductDto) {
    await this.findOne(id);
    // Tăng version để giao dịch giữ kho đang chạy phải Ä‘á»c lại tồn kho mới.
    return ProductResponseDto.from(
      await this.prisma.product.update({ where: { id }, data: { name:data.name, category:data.category, price:data.price, stock:data.stock, imageUrl:data.imageUrl, version: { increment: 1 } } }),
    );
  }
}
