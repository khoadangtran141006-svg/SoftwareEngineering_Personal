import { BadRequestException, Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { Product } from '../products/entities/product.entity.js';

@Injectable()
export class InventoryService {
  private static readonly MAX_RESERVE_ATTEMPTS = 5;
  private static readonly RETRY_BACKOFF_MS = 5;

  async reserve(manager: EntityManager, product: Product, quantity: number) {
    for (let attempt = 0; attempt < InventoryService.MAX_RESERVE_ATTEMPTS; attempt += 1) {
      const current = await manager.findOne(Product, {
        where: { id: product.id },
      });

      if (!current || current.stock < quantity) {
        throw this.insufficientStock(product.name);
      }

      const result = await manager
        .createQueryBuilder()
        .update(Product)
        .set({
          stock: () => 'stock - :quantity',
          version: () => 'version + 1',
        })
        .where(
          'id = :id AND version = :version AND stock >= :quantity',
          { id: current.id, version: current.version, quantity },
        )
        .execute();

      if (result.affected) return;

      if (attempt + 1 < InventoryService.MAX_RESERVE_ATTEMPTS) {
        await new Promise((resolve) =>
          setTimeout(resolve, InventoryService.RETRY_BACKOFF_MS * (attempt + 1)),
        );
      }
    }

    // A depleted stock or an exhausted version-conflict retry uses the same domain error.
    throw this.insufficientStock(product.name);
  }

  async reserveRecipe(manager: EntityManager, productId: number, size: string, toppings: string[], cups: number, orderId: number) {
    const recipe = (await manager.query('SELECT r.id FROM recipes r WHERE r."productId"=$1 AND r.size_code=$2 AND r.is_active=true UNION ALL SELECT r.id FROM recipes r WHERE r."productId"=$1 AND r.size_code=\'*\' AND r.is_active=true AND NOT EXISTS(SELECT 1 FROM recipes x WHERE x."productId"=$1 AND x.size_code=$2 AND x.is_active=true) LIMIT 1',[productId,size]))[0];
    if (!recipe) return false;
    const rows = await manager.query('SELECT ri."ingredientId",ri.quantity,i.name,i.stock,i.average_cost FROM recipe_items ri JOIN ingredients i ON i.id=ri."ingredientId" WHERE ri."recipeId"=$1 FOR UPDATE OF i',[recipe.id]);
    const toppingRows = toppings.length ? await manager.query(`SELECT tr."ingredientId",tr.quantity,i.name,i.stock,i.average_cost FROM topping_recipes tr JOIN ingredients i ON i.id=tr."ingredientId" JOIN toppings t ON t.id=tr."toppingId" WHERE t.name=ANY($1) FOR UPDATE OF i`,[toppings]) : [];
    const combined = new Map<number,{ingredientId:number;quantity:number;name:string;stock:number;average_cost:number}>();
    for(const row of [...rows,...toppingRows]){const existing=combined.get(row.ingredientId);combined.set(row.ingredientId,{...row,quantity:Number(row.quantity)+(existing?.quantity??0)});}
    for(const row of combined.values()) if(Number(row.stock)<row.quantity*cups) throw new BadRequestException(`Nguyên liệu ${row.name} không đủ tồn kho`);
    for(const row of combined.values()){const amount=row.quantity*cups; await manager.query('UPDATE ingredients SET stock=stock-$2::numeric WHERE id=$1',[row.ingredientId,amount]); await manager.query(`INSERT INTO stock_movements("ingredientId",kind,quantity,unit_cost,reference_type,reference_id) VALUES($1,'SALE',-$2::numeric,$3,'order',$4)`,[row.ingredientId,amount,row.average_cost,String(orderId)]);}
    return true;
  }

  /** Hoàn lại tồn kho (ví dụ khi đơn bị hủy). */
  async release(manager: EntityManager, productId: number, quantity: number) {
    await manager
      .createQueryBuilder()
      .update(Product)
      .set({
        stock: () => 'stock + :quantity',
        version: () => 'version + 1',
      })
      .where('id = :id', { id: productId, quantity })
      .execute();
  }

  async releaseOrder(manager: EntityManager, orderId: number) {
    const moves = await manager.query(`SELECT "ingredientId",sum(-quantity) quantity,round(avg(unit_cost))::int unit_cost FROM stock_movements WHERE reference_type='order' AND reference_id=$1 AND kind='SALE' GROUP BY "ingredientId"`,[String(orderId)]);
    for(const row of moves){ await manager.query('UPDATE ingredients SET stock=stock+$2::numeric WHERE id=$1',[row.ingredientId,row.quantity]); await manager.query(`INSERT INTO stock_movements("ingredientId",kind,quantity,unit_cost,reference_type,reference_id) VALUES($1,'RETURN',$2::numeric,$3,'order',$4)`,[row.ingredientId,row.quantity,row.unit_cost,String(orderId)]); }
  }

  private insufficientStock(productName: string) {
    return new BadRequestException(
      `Sản phẩm "${productName}" không đủ số lượng trong kho`,
    );
  }
}
