import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Header, NotFoundException, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { Request } from 'express';

const DASHBOARD_PERIODS = ['today', 'week', 'month'] as const;
type DashboardPeriod = (typeof DASHBOARD_PERIODS)[number];

const PAID_ORDER_REVENUE_CTE = `
  WITH paid_orders AS (
    SELECT c.order_id,
      sum(CASE WHEN c.direction = 'IN' THEN c.amount ELSE -c.amount END)::bigint revenue
    FROM cash_entries c
    JOIN orders o ON o.id = c.order_id
    WHERE c.created_at >= $1::timestamptz
      AND c.created_at < $2::timestamptz
      AND o.status IN ('PAID', 'PREPARING', 'READY', 'COMPLETED')
      AND ((c.direction = 'IN' AND c.category = 'ORDER')
        OR (c.direction = 'OUT' AND c.category = 'REFUND'))
    GROUP BY c.order_id
    HAVING bool_or(c.direction = 'IN' AND c.category = 'ORDER')
  )
`;

@Controller('admin') @UseGuards(JwtAuthGuard)
export class AdminController {
  constructor(private readonly db: DataSource) {}
  private role(req: Request & {user:{id:number;role:string}}, owner = false) { if (owner ? req.user.role !== 'OWNER' : !['OWNER','STAFF'].includes(req.user.role)) throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này'); }
  @Get('dashboard') async dashboard(@Req() req: Request & {user:{id:number;role:string}}, @Query('period') period: DashboardPeriod = 'today') {
    this.role(req,true);
    if (!DASHBOARD_PERIODS.includes(period)) throw new BadRequestException('Khoảng thời gian không hợp lệ');

    const [window] = await this.db.query(`
      WITH local_clock AS (
        SELECT now() AT TIME ZONE 'Asia/Ho_Chi_Minh' AS local_now
      ),
      local_window AS (
        SELECT local_now,
          CASE $1::text
            WHEN 'today' THEN date_trunc('day', local_now)
            WHEN 'week' THEN date_trunc('week', local_now)
            WHEN 'month' THEN date_trunc('month', local_now)
          END AS starts_local,
          CASE $1::text
            WHEN 'today' THEN date_trunc('day', local_now) + interval '1 day'
            WHEN 'week' THEN date_trunc('week', local_now) + interval '1 week'
            WHEN 'month' THEN date_trunc('month', local_now) + interval '1 month'
          END AS ends_local
        FROM local_clock
      )
      SELECT starts_local AT TIME ZONE 'Asia/Ho_Chi_Minh' AS starts_at,
        least(ends_local, local_now) AT TIME ZONE 'Asia/Ho_Chi_Minh' AS ends_at,
        CASE WHEN $1::text = 'today' THEN 'hour' ELSE 'day' END AS bucket_unit
      FROM local_window
    `, [period]);
    const parameters = [window.starts_at, window.ends_at];
    const [summary, chart, popular, channels, costs, low, noRecipe] = await Promise.all([
      this.db.query(`${PAID_ORDER_REVENUE_CTE}
        SELECT coalesce(sum(revenue), 0)::bigint revenue, count(*)::int orders
        FROM paid_orders`, parameters),
      this.db.query(`
        WITH local_window AS (
          SELECT $1::timestamptz AT TIME ZONE 'Asia/Ho_Chi_Minh' AS starts_local,
            $2::timestamptz AT TIME ZONE 'Asia/Ho_Chi_Minh' AS ends_local
        ),
        buckets AS (
          SELECT generate_series(
            date_trunc($3::text, starts_local),
            date_trunc($3::text, ends_local),
            CASE WHEN $3::text = 'hour' THEN interval '1 hour' ELSE interval '1 day' END
          ) AS bucket
          FROM local_window
        ),
        revenue_by_bucket AS (
          SELECT date_trunc($3::text, c.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS bucket,
            sum(CASE WHEN c.direction = 'IN' THEN c.amount ELSE -c.amount END)::bigint revenue
          FROM cash_entries c
          JOIN orders o ON o.id = c.order_id
          WHERE c.created_at >= $1::timestamptz AND c.created_at < $2::timestamptz
            AND o.status IN ('PAID', 'PREPARING', 'READY', 'COMPLETED')
            AND ((c.direction = 'IN' AND c.category = 'ORDER')
              OR (c.direction = 'OUT' AND c.category = 'REFUND'))
          GROUP BY 1
        )
        SELECT to_char(b.bucket, CASE WHEN $3::text = 'hour' THEN 'HH24' ELSE 'YYYY-MM-DD' END) bucket,
          coalesce(r.revenue, 0)::bigint revenue
        FROM buckets b
        LEFT JOIN revenue_by_bucket r ON r.bucket = b.bucket
        ORDER BY b.bucket
      `, [...parameters, window.bucket_unit]),
      this.db.query(`${PAID_ORDER_REVENUE_CTE}
        SELECT coalesce(oi."productNameSnapshot", p.name) name, sum(oi.quantity)::int quantity
        FROM order_items oi
        JOIN paid_orders po ON po.order_id = oi."orderId"
        LEFT JOIN products p ON p.id = oi."productId"
        GROUP BY 1
        ORDER BY 2 DESC, 1
        LIMIT 5`, parameters),
      this.db.query(`${PAID_ORDER_REVENUE_CTE}
        SELECT o."salesChannel" channel, count(*)::int orders, coalesce(sum(po.revenue), 0)::bigint revenue
        FROM paid_orders po
        JOIN orders o ON o.id = po.order_id
        WHERE o."salesChannel" IN ('IN_STORE', 'ONLINE')
        GROUP BY o."salesChannel"
        ORDER BY o."salesChannel"`, parameters),
      this.db.query(`${PAID_ORDER_REVENUE_CTE}
        SELECT coalesce(sum(abs(sm.quantity) * sm.unit_cost), 0)::bigint cost
        FROM stock_movements sm
        JOIN paid_orders po ON sm.reference_id = po.order_id::text
        WHERE sm.kind = 'SALE'`, parameters),
      this.db.query(`SELECT id,name,stock,warning_threshold,usage_unit FROM ingredients WHERE is_active AND stock<=warning_threshold ORDER BY name`),
      this.db.query(`SELECT p.id,p.name FROM products p WHERE p."isActive" AND NOT EXISTS(SELECT 1 FROM recipes r WHERE r."productId"=p.id AND r.is_active)`),
    ]);
    const revenue = Number(summary[0].revenue);
    const orders = Number(summary[0].orders);
    const cogs = Number(costs[0].cost);
    return {
      period,
      revenue,
      orders,
      averageOrder: orders ? Math.round(revenue / orders) : 0,
      grossProfit: revenue - cogs,
      chart: chart.map((row: { bucket: string; revenue: number }) => ({ ...row, revenue: Number(row.revenue) })),
      popular,
      channels: channels.map((row: { channel: string; orders: number; revenue: number }) => ({
        ...row,
        orders: Number(row.orders),
        revenue: Number(row.revenue),
      })),
      lowIngredients: low,
      missingRecipes: noRecipe,
    };
  }
  @Get('stock/overview') async stockOverview(@Req() req:Request & {user:{id:number;role:string}}) {
    this.role(req,true);
    return this.db.query(`SELECT i.id,i.name,i.purchase_unit,i.usage_unit,i.conversion_factor,i.stock,i.warning_threshold,i.average_cost,coalesce(sum(abs(sm.quantity)) FILTER(WHERE sm.kind='SALE' AND sm.created_at>now()-interval '4 hours'),0) used_4h FROM ingredients i LEFT JOIN stock_movements sm ON sm."ingredientId"=i.id WHERE i.is_active GROUP BY i.id ORDER BY i.name`);
  }
  @Get('permissions') async permissions(@Req() req:Request & {user:{id:number;role:string}}) { this.role(req,true); return this.db.query('SELECT role,permission_key,enabled FROM role_permissions ORDER BY permission_key,role'); }
  @Get('my-permissions') async myPermissions(@Req() req:Request & {user:{id:number;role:string}}) { this.role(req); return req.user.role==='OWNER'?['STAFF_SALES','STAFF_KITCHEN','STAFF_SHIFT']:this.db.query('SELECT permission_key FROM role_permissions WHERE role=$1 AND enabled=true',[req.user.role]).then((rows:Array<{permission_key:string}>)=>rows.map(row=>row.permission_key)); }
  @Post('permissions') async updatePermission(@Req() req:Request & {user:{id:number;role:string}}, @Body() b:{role:string;permission:string;enabled:boolean}) {
    this.role(req,true);
    if(b.role!=='STAFF'||!['STAFF_SALES','STAFF_KITCHEN','STAFF_SHIFT'].includes(b.permission)||typeof b.enabled!=='boolean') throw new BadRequestException('Quyền này chỉ có thể cấu hình cho nhân viên');
    await this.db.query('UPDATE role_permissions SET enabled=$3,updated_at=now() WHERE role=$1 AND permission_key=$2',[b.role,b.permission,b.enabled]);
    return {role:b.role,permission:b.permission,enabled:b.enabled};
  }
  @Get('settings') async settings(@Req() req: Request & {user:{id:number;role:string}}) { this.role(req,true); return this.db.query('SELECT key,value FROM store_settings ORDER BY key'); }
  @Post('settings') async saveSettings(@Req() req: Request & {user:{id:number;role:string}},@Body() b:{settings:Record<string,string>}) { this.role(req,true); for(const [key,value] of Object.entries(b.settings)) await this.db.query('INSERT INTO store_settings(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now()',[key,String(value)]); return {message:'Đã lưu cài đặt quán'}; }
  @Get('menu') async menu(@Req() req: Request & {user:{id:number;role:string}}) { this.role(req,true); const [categories, products, toppings, promotions] = await Promise.all([this.db.query('SELECT * FROM categories ORDER BY sort_order,id'),this.db.query('SELECT p.*,c.name "categoryName" FROM products p LEFT JOIN categories c ON c.id=p."categoryId" WHERE p.deleted_at IS NULL ORDER BY p.id'),this.db.query('SELECT * FROM toppings WHERE deleted_at IS NULL ORDER BY id'),this.db.query('SELECT * FROM promotions WHERE deleted_at IS NULL ORDER BY id')]); return {categories,products,toppings,promotions}; }
  @Post('categories') async category(@Req() req: Request & {user:{id:number;role:string}}, @Body() b:{name:string;slug:string}) { this.role(req,true); if(!b.name?.trim()||!b.slug?.trim())throw new BadRequestException('Tên và mã danh mục là bắt buộc'); return (await this.db.query('INSERT INTO categories(name,slug) VALUES($1,$2) RETURNING *',[b.name.trim(),b.slug.trim().toLowerCase()]))[0]; }
  @Post('categories/update') async updateCategory(@Req() req:Request & {user:{id:number;role:string}},@Body() b:{id:number;name:string;slug:string;isActive:boolean}) {this.role(req,true);return (await this.db.query('UPDATE categories SET name=$2,slug=$3,is_active=$4 WHERE id=$1 RETURNING *',[b.id,b.name,b.slug,b.isActive]))[0];}
  @Post('menu/products') async product(@Req() req: Request & {user:{id:number;role:string}},@Body() b:{name:string;categoryId:number;price:number;imageUrl:string;description?:string}) { this.role(req,true); if(!Number.isSafeInteger(b.price)||b.price<0) throw new BadRequestException('Giá phải là số nguyên VND'); const product=(await this.db.query('INSERT INTO products(name,category,price,"imageUrl","categoryId",description) SELECT $1,c.slug,$3,$4,$2,$5 FROM categories c WHERE c.id=$2 RETURNING *',[b.name,b.categoryId,b.price,b.imageUrl,b.description??'']))[0]; if(product){await this.db.query(`INSERT INTO product_sizes("productId",code,name,price) VALUES($1,'S','Nhỏ',$2),($1,'M','Vừa',$3),($1,'L','Lớn',$4) ON CONFLICT DO NOTHING`,[product.id,b.price,b.price+5000,b.price+10000]);await this.audit(req.user.id,'CREATE_PRODUCT','PRODUCT',String(product.id),{price:b.price});} return product; }
  @Post('menu/product-toppings') async productToppings(@Req() req: Request & {user:{id:number;role:string}},@Body() b:{productId:number;toppingId:number;enabled:boolean}) { this.role(req,true); if(b.enabled) await this.db.query('INSERT INTO product_toppings("productId","toppingId") VALUES($1,$2) ON CONFLICT DO NOTHING',[b.productId,b.toppingId]); else await this.db.query('DELETE FROM product_toppings WHERE "productId"=$1 AND "toppingId"=$2',[b.productId,b.toppingId]); return {ok:true}; }
  @Post('menu/product-active') async productActive(@Req() req: Request & {user:{id:number;role:string}},@Body() b:{productId:number;isActive:boolean}) { this.role(req,true); return (await this.db.query('UPDATE products SET "isActive"=$2 WHERE id=$1 AND deleted_at IS NULL RETURNING id,"isActive"',[b.productId,b.isActive]))[0]; }
  @Delete('menu/products/:id') async deleteProduct(@Req() req: Request & {user:{id:number;role:string}},@Param('id',ParseIntPipe) id:number) { this.role(req,true); const row=(await this.db.query('UPDATE products SET deleted_at=now(),"isActive"=false WHERE id=$1 AND deleted_at IS NULL RETURNING id',[id]))[0]; if(!row)throw new NotFoundException('Không tìm thấy món đang bán'); await this.audit(req.user.id,'DELETE_PRODUCT','PRODUCT',String(id),{}); return {ok:true}; }
  @Post('menu/product-update') async updateProduct(@Req() req: Request & {user:{id:number;role:string}},@Body() b:{productId:number;name:string;categoryId:number;price:number;imageUrl:string;description?:string}) { this.role(req,true); if(!Number.isSafeInteger(b.price)||b.price<0) throw new BadRequestException('Giá phải là số nguyên VND'); const before=(await this.db.query('SELECT price FROM products WHERE id=$1',[b.productId]))[0]; const product=(await this.db.query('UPDATE products p SET name=$2,category=c.slug,"categoryId"=c.id,price=$4,"imageUrl"=$5,description=$6 FROM categories c WHERE p.id=$1 AND p.deleted_at IS NULL AND c.id=$3 RETURNING p.*',[b.productId,b.name,b.categoryId,b.price,b.imageUrl,b.description??'']))[0]; if(product&&before&&Number(before.price)!==b.price){await this.db.query(`UPDATE product_sizes SET price=$2 WHERE "productId"=$1 AND code='S'`,[b.productId,b.price]);await this.audit(req.user.id,'CHANGE_PRODUCT_PRICE','PRODUCT',String(b.productId),{from:Number(before.price),to:b.price});} return product; }
  @Post('menu/sizes') async size(@Req() req: Request & {user:{id:number;role:string}},@Body() b:{productId:number;code:string;name:string;price:number}) { this.role(req,true); if(!Number.isSafeInteger(b.price)||b.price<0) throw new BadRequestException('Giá phải là số nguyên VND'); const size=(await this.db.query('INSERT INTO product_sizes("productId",code,name,price) VALUES($1,$2,$3,$4) ON CONFLICT("productId",code) DO UPDATE SET name=excluded.name,price=excluded.price RETURNING *',[b.productId,b.code,b.name,b.price]))[0]; if(size)await this.audit(req.user.id,'CHANGE_SIZE_PRICE','PRODUCT_SIZE',String(size.id),{price:b.price,productId:b.productId}); return size; }
  @Post('menu/size-active') async sizeActive(@Req() req:Request & {user:{id:number;role:string}},@Body() b:{id:number;isActive:boolean}) {this.role(req,true);return (await this.db.query('UPDATE product_sizes SET is_active=$2 WHERE id=$1 RETURNING *',[b.id,b.isActive]))[0];}
  @Post('menu/toppings') async topping(@Req() req: Request & {user:{id:number;role:string}},@Body() b:{name:string;price:number}) { this.role(req,true); if(!Number.isSafeInteger(b.price)||b.price<0) throw new BadRequestException('Giá phải là số nguyên VND'); return (await this.db.query('INSERT INTO toppings(name,price) VALUES($1,$2) RETURNING *',[b.name,b.price]))[0]; }
  @Post('menu/topping-update') async updateTopping(@Req() req:Request & {user:{id:number;role:string}},@Body() b:{id:number;name:string;price:number;isActive:boolean}) {this.role(req,true);if(!Number.isSafeInteger(b.price)||b.price<0)throw new BadRequestException('Giá phải là số nguyên VND');return (await this.db.query('UPDATE toppings SET name=$2,price=$3,is_active=$4 WHERE id=$1 AND deleted_at IS NULL RETURNING *',[b.id,b.name,b.price,b.isActive]))[0];}
  @Delete('menu/toppings/:id') async deleteTopping(@Req() req: Request & {user:{id:number;role:string}},@Param('id',ParseIntPipe) id:number) { this.role(req,true); const row=(await this.db.query('UPDATE toppings SET deleted_at=now(),is_active=false WHERE id=$1 AND deleted_at IS NULL RETURNING id',[id]))[0]; if(!row)throw new NotFoundException('Không tìm thấy topping đang bán'); await this.audit(req.user.id,'DELETE_TOPPING','TOPPING',String(id),{}); return {ok:true}; }
  @Post('menu/promotions') async promotion(@Req() req: Request & {user:{id:number;role:string}},@Body() b:{code:string;discountPercent:number;discountAmount?:number}) { this.role(req,true); if(!b.code?.trim()||!Number.isSafeInteger(b.discountPercent)||b.discountPercent<0||b.discountPercent>100||!Number.isSafeInteger(b.discountAmount??0)||(b.discountAmount??0)<0)throw new BadRequestException('Mã hoặc mức giảm không hợp lệ'); return (await this.db.query('INSERT INTO promotions(code,discount_percent,discount_amount) VALUES($1,$2,$3) ON CONFLICT(code) WHERE deleted_at IS NULL DO UPDATE SET discount_percent=excluded.discount_percent,discount_amount=excluded.discount_amount,is_active=true RETURNING *',[b.code.toUpperCase(),b.discountPercent,b.discountAmount??0]))[0]; }
  @Delete('menu/promotions/:id') async deletePromotion(@Req() req: Request & {user:{id:number;role:string}},@Param('id',ParseIntPipe) id:number) { this.role(req,true); const row=(await this.db.query('UPDATE promotions SET deleted_at=now(),is_active=false WHERE id=$1 AND deleted_at IS NULL RETURNING id',[id]))[0]; if(!row)throw new NotFoundException('Không tìm thấy mã khuyến mãi đang dùng'); await this.audit(req.user.id,'DELETE_PROMOTION','PROMOTION',String(id),{}); return {ok:true}; }
  @Get('payments/sepay/reconciliation') async sepayReconciliation(@Req() req:Request & {user:{id:number;role:string}}) { this.role(req,true); return this.db.query(`SELECT id,transaction_id,gateway,account_number,transfer_type,content,reference_code,transfer_amount,description,transaction_date,outcome,order_id,created_at FROM sepay_transactions WHERE resolved_at IS NULL ORDER BY created_at DESC LIMIT 500`); }
  @Patch('payments/sepay/reconciliation/:id/resolve') async resolveSepay(@Req() req:Request & {user:{id:number;role:string}},@Param('id',ParseIntPipe) id:number,@Body() body:{note:string}) { this.role(req,true); if(!body.note?.trim())throw new BadRequestException('Cần nhập ghi chú đối soát'); const row=(await this.db.query('UPDATE sepay_transactions SET resolved_at=now(),resolved_by=$2,resolution_note=$3 WHERE id=$1 AND resolved_at IS NULL RETURNING id',[id,req.user.id,body.note.trim()]))[0]; if(!row)throw new NotFoundException('Không tìm thấy giao dịch cần đối soát'); await this.audit(req.user.id,'RESOLVE_SEPAY_TRANSACTION','SEPAY_TRANSACTION',String(id),{note:body.note.trim()}); return {ok:true}; }
  @Get('ingredients') async ingredients(@Req() req: Request & {user:{id:number;role:string}}) { this.role(req,true); return this.db.query('SELECT * FROM ingredients ORDER BY name'); }
  @Post('ingredients') async ingredient(@Req() req: Request & {user:{id:number;role:string}},@Body() b:{name:string;purchaseUnit:string;usageUnit:string;conversionFactor:number;warningThreshold:number}) { this.role(req,true); if(!b.name?.trim()||!Number.isFinite(b.conversionFactor)||b.conversionFactor<=0||!Number.isFinite(b.warningThreshold)||b.warningThreshold<0)throw new BadRequestException('Thông tin nguyên liệu không hợp lệ'); return (await this.db.query('INSERT INTO ingredients(name,purchase_unit,usage_unit,conversion_factor,warning_threshold) VALUES($1,$2,$3,$4,$5) ON CONFLICT(name) DO UPDATE SET purchase_unit=excluded.purchase_unit,usage_unit=excluded.usage_unit,conversion_factor=excluded.conversion_factor,warning_threshold=excluded.warning_threshold RETURNING *',[b.name.trim(),b.purchaseUnit,b.usageUnit,b.conversionFactor,b.warningThreshold]))[0]; }
  @Post('recipes') async recipe(@Req() req: Request & {user:{id:number;role:string}},@Body() b:{productId:number;sizeCode?:string;items:Array<{ingredientId:number;quantity:number}>}) { this.role(req,true); if(!Array.isArray(b.items)||!b.items.length||b.items.some(i=>!Number.isFinite(i.quantity)||i.quantity<=0))throw new BadRequestException('Công thức cần ít nhất một lượng nguyên liệu hợp lệ'); return this.db.transaction(async m=>{ const r=(await m.query('INSERT INTO recipes("productId",size_code) VALUES($1,$2) ON CONFLICT("productId",size_code) DO UPDATE SET is_active=true RETURNING id',[b.productId,b.sizeCode??'*']))[0]; for(const i of b.items) await m.query('INSERT INTO recipe_items("recipeId","ingredientId",quantity) VALUES($1,$2,$3) ON CONFLICT("recipeId","ingredientId") DO UPDATE SET quantity=excluded.quantity',[r.id,i.ingredientId,i.quantity]); return {id:r.id}; }); }
  @Post('topping-recipes') async toppingRecipe(@Req() req:Request & {user:{id:number;role:string}},@Body() b:{toppingId:number;ingredientId:number;quantity:number}) { this.role(req,true); await this.db.query('INSERT INTO topping_recipes("toppingId","ingredientId",quantity) VALUES($1,$2,$3) ON CONFLICT("toppingId","ingredientId") DO UPDATE SET quantity=excluded.quantity',[b.toppingId,b.ingredientId,b.quantity]); return {ok:true}; }
  @Post('stock/adjust') async adjustStock(@Req() req:Request & {user:{id:number;role:string}},@Body() b:{ingredientId:number;kind:'COUNT'|'WASTE';quantity:number;note?:string}) { this.role(req,true); if(!Number.isFinite(b.quantity)||b.quantity<0) throw new BadRequestException('Số lượng không hợp lệ'); return this.db.transaction(async m=>{const i=(await m.query('SELECT stock FROM ingredients WHERE id=$1 FOR UPDATE',[b.ingredientId]))[0];if(!i)throw new BadRequestException('Không tìm thấy nguyên liệu');const delta=b.kind==='COUNT'?b.quantity-Number(i.stock):-b.quantity;if(Number(i.stock)+delta<0)throw new BadRequestException('Tồn kho không đủ');await m.query('UPDATE ingredients SET stock=stock+$2 WHERE id=$1',[b.ingredientId,delta]);await m.query('INSERT INTO stock_movements("ingredientId",kind,quantity,note,"actorId") VALUES($1,$2,$3,$4,$5)',[b.ingredientId,b.kind,delta,b.note??'',req.user.id]);await m.query('INSERT INTO audit_logs("actorId",action,entity,"entityId",details) VALUES($1,$2,$3,$4,$5)',[req.user.id,b.kind==='COUNT'?'STOCK_COUNT':'STOCK_WASTE','INGREDIENT',String(b.ingredientId),JSON.stringify({delta,note:b.note})]);return {stock:Number(i.stock)+delta};}); }
  @Get('stock/movements') async movements(@Req() req:Request & {user:{id:number;role:string}}) { this.role(req,true); return this.db.query(`SELECT sm.*,i.name,i.usage_unit,u.name "actorName" FROM stock_movements sm JOIN ingredients i ON i.id=sm."ingredientId" LEFT JOIN users u ON u.id=sm."actorId" ORDER BY sm.created_at DESC LIMIT 500`); }
  @Post('stock/receipt') async receipt(@Req() req: Request & {user:{id:number;role:string}},@Body() b:{supplier:string;items:Array<{ingredientId:number;quantity:number;unitCost:number}>}) { this.role(req,true); return this.db.transaction(async m=>{ const receipt=(await m.query('INSERT INTO purchase_receipts(supplier,"actorId") VALUES($1,$2) RETURNING id',[b.supplier,req.user.id]))[0]; let total=0; for(const i of b.items){ if(i.quantity<=0||i.unitCost<0) throw new BadRequestException('Số lượng hoặc đơn giá không hợp lệ'); const ing=(await m.query('SELECT conversion_factor,stock,average_cost FROM ingredients WHERE id=$1 FOR UPDATE',[i.ingredientId]))[0]; if(!ing) throw new BadRequestException('Không tìm thấy nguyên liệu'); const usage=Number(i.quantity)*Number(ing.conversion_factor), cost=Math.round(Number(i.quantity)*i.unitCost), unitCost=Math.round(Number(i.unitCost)/Number(ing.conversion_factor)); total+=cost; await m.query('INSERT INTO purchase_receipt_items("receiptId","ingredientId",quantity,unit_cost,usage_quantity) VALUES($1,$2,$3,$4,$5)',[receipt.id,i.ingredientId,i.quantity,i.unitCost,usage]); const average=Math.round((Number(ing.stock)*Number(ing.average_cost)+usage*unitCost)/(Number(ing.stock)+usage)); await m.query('UPDATE ingredients SET stock=stock+$2,average_cost=$3 WHERE id=$1',[i.ingredientId,usage,average]); await m.query(`INSERT INTO stock_movements("ingredientId",kind,quantity,unit_cost,reference_type,reference_id,"actorId") VALUES($1,'PURCHASE',$2,$3,'receipt',$4,$5)`,[i.ingredientId,usage,unitCost,String(receipt.id),req.user.id]); } await m.query('UPDATE purchase_receipts SET total=$2 WHERE id=$1',[receipt.id,total]); await m.query(`INSERT INTO cash_entries(direction,category,amount,description,"receiptId","actorId") VALUES('OUT','INGREDIENT',$1,$2,$3,$4)`,[total,`Nhập hàng ${b.supplier}`,receipt.id,req.user.id]); return {id:receipt.id,total}; }); }
  @Post('cash') async cash(@Req() req: Request & {user:{id:number;role:string}},@Body() b:{direction:'IN'|'OUT';category:string;amount:number;description:string;paymentMethod?:string}) { this.role(req,true); if(!Number.isSafeInteger(b.amount)||b.amount<0) throw new BadRequestException('Số tiền phải là số nguyên VND'); return (await this.db.query('INSERT INTO cash_entries(direction,category,amount,description,"paymentMethod","actorId") VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[b.direction,b.category,b.amount,b.description,b.paymentMethod??null,req.user.id]))[0]; }
  @Get('reports') async reports(@Req() req: Request & {user:{id:number;role:string}}, @Query('from') from?:string, @Query('to') to?:string, @Query('groupBy') groupBy='day') { this.role(req,true); if(!['day','month','year'].includes(groupBy)) throw new BadRequestException('Chu kỳ báo cáo không hợp lệ'); const [sales, cash, popular, costs, paymentMethods] = await Promise.all([this.db.query(`SELECT date_trunc($3,p."createdAt" AT TIME ZONE 'Asia/Ho_Chi_Minh') day,sum(p.amount)::bigint revenue,count(DISTINCT p."orderId")::int orders FROM payments p JOIN orders o ON o.id=p."orderId" WHERE p.status='SUCCEEDED' AND o.status<>'CANCELLED' AND ($1::date IS NULL OR p."createdAt">=($1::date AT TIME ZONE 'Asia/Ho_Chi_Minh')) AND ($2::date IS NULL OR p."createdAt"<(($2::date+interval '1 day') AT TIME ZONE 'Asia/Ho_Chi_Minh')) GROUP BY 1 ORDER BY 1`,[from??null,to??null,groupBy]),this.db.query(`SELECT direction,sum(amount)::bigint amount FROM cash_entries WHERE ($1::date IS NULL OR created_at >= ($1::date AT TIME ZONE 'Asia/Ho_Chi_Minh')) AND ($2::date IS NULL OR created_at < (($2::date+interval '1 day') AT TIME ZONE 'Asia/Ho_Chi_Minh')) GROUP BY direction`,[from??null,to??null]),this.db.query(`SELECT coalesce(oi."productNameSnapshot",p.name) name,sum(oi.quantity)::int quantity FROM order_items oi JOIN orders o ON o.id=oi."orderId" LEFT JOIN products p ON p.id=oi."productId" WHERE o.status NOT IN ('CANCELLED','PAYMENT_FAILED') AND ($1::date IS NULL OR o."createdAt">=($1::date AT TIME ZONE 'Asia/Ho_Chi_Minh')) AND ($2::date IS NULL OR o."createdAt"<(($2::date+interval '1 day') AT TIME ZONE 'Asia/Ho_Chi_Minh')) GROUP BY 1 ORDER BY 2 DESC LIMIT 10`,[from??null,to??null]),this.db.query(`SELECT coalesce(sum(-sm.quantity*sm.unit_cost),0)::bigint cogs FROM stock_movements sm JOIN orders o ON sm.reference_id=o.id::text WHERE sm.kind IN ('SALE','RETURN') AND o.status<>'CANCELLED' AND ($1::date IS NULL OR o."createdAt">=($1::date AT TIME ZONE 'Asia/Ho_Chi_Minh')) AND ($2::date IS NULL OR o."createdAt"<(($2::date+interval '1 day') AT TIME ZONE 'Asia/Ho_Chi_Minh'))`,[from??null,to??null]),this.db.query(`SELECT p.method,sum(p.amount)::bigint amount,count(*)::int transactions FROM payments p JOIN orders o ON o.id=p."orderId" WHERE p.status='SUCCEEDED' AND o.status<>'CANCELLED' AND ($1::date IS NULL OR p."createdAt">=($1::date AT TIME ZONE 'Asia/Ho_Chi_Minh')) AND ($2::date IS NULL OR p."createdAt"<(($2::date+interval '1 day') AT TIME ZONE 'Asia/Ho_Chi_Minh')) GROUP BY p.method ORDER BY p.method`,[from??null,to??null])]); return {sales,cash,popular,costOfGoods:costs[0].cogs,paymentMethods,grossProfitEstimate:sales.reduce((n:number,row:{revenue:number})=>n+Number(row.revenue),0)-Number(costs[0].cogs)}; }
  @Get('reports.csv') @Header('Content-Type','text/csv; charset=utf-8') @Header('Content-Disposition','attachment; filename="brewlite-report.csv"') async reportCsv(@Req() req:Request & {user:{id:number;role:string}},@Query('from') from?:string,@Query('to') to?:string,@Query('groupBy') groupBy='day') { const data=await this.reports(req,from,to,groupBy); return '\uFEFFNgày,Doanh thu VND,Số đơn\r\n'+data.sales.map((r:{day:string;revenue:number;orders:number})=>`${new Date(r.day).toLocaleDateString('sv-SE')},${r.revenue},${r.orders}`).join('\r\n'); }
  @Get('shifts') async shifts(@Req() req: Request & {user:{id:number;role:string}}) { this.role(req); await this.assertPermission(req, 'STAFF_SHIFT'); return req.user.role==='OWNER'?this.db.query('SELECT * FROM register_shifts ORDER BY id DESC LIMIT 100'):this.db.query('SELECT * FROM register_shifts WHERE "staffId"=$1 ORDER BY id DESC LIMIT 100',[req.user.id]); }
  @Get('shifts/current-report') async shiftReport(@Req() req: Request & {user:{id:number;role:string}}) {
    this.role(req); await this.assertPermission(req, 'STAFF_SHIFT');
    const shift=(await this.db.query('SELECT * FROM register_shifts WHERE "staffId"=$1 ORDER BY id DESC LIMIT 1',[req.user.id]))[0];
    if(!shift)return {shift:null,orders:0,cash:0,transfer:0,expectedCash:0};
    const rows=(await this.db.query(`SELECT count(DISTINCT c.order_id) FILTER(WHERE c.direction='IN' AND c.category='ORDER' AND o.status IN ('PAID','PREPARING','READY','COMPLETED'))::int orders,coalesce(sum(c.amount) FILTER(WHERE c.direction='IN' AND c.category='ORDER' AND c."paymentMethod"='Tiền mặt'),0)-coalesce(sum(c.amount) FILTER(WHERE c.direction='OUT' AND c.category='REFUND' AND c."paymentMethod"='Tiền mặt'),0) cash,coalesce(sum(c.amount) FILTER(WHERE c.direction='IN' AND c.category='ORDER' AND c."paymentMethod"<>'Tiền mặt'),0)-coalesce(sum(c.amount) FILTER(WHERE c.direction='OUT' AND c.category='REFUND' AND c."paymentMethod"<>'Tiền mặt'),0) transfer,coalesce(sum(c.amount) FILTER(WHERE c.direction='IN' AND c.category='ORDER' AND c."paymentMethod"='Tiền mặt'),0)-coalesce(sum(c.amount) FILTER(WHERE c.direction='OUT' AND c.category='REFUND' AND c."paymentMethod"='Tiền mặt'),0)+$3::integer expected_cash FROM cash_entries c LEFT JOIN orders o ON o.id=c.order_id WHERE c."actorId"=$1 AND c.created_at >= $2 AND ($4::timestamptz IS NULL OR c.created_at < $4)`,[req.user.id,shift.opened_at,Number(shift.opening_cash),shift.closed_at]))[0];
    return {shift,orders:Number(rows.orders),cash:Number(rows.cash),transfer:Number(rows.transfer),expectedCash:Number(rows.expected_cash)};
  }
  @Get('orders.csv') @Header('Content-Type','text/csv; charset=utf-8') @Header('Content-Disposition','attachment; filename="bi-kaffee-orders.csv"') async ordersCsv(@Req() req:Request & {user:{id:number;role:string}},@Query('from') from?:string,@Query('to') to?:string,@Query('channel') channel?:string) {
    this.role(req,true);
    const allowed=['IN_STORE','ONLINE'];
    if(channel&&!allowed.includes(channel))throw new BadRequestException('Kênh bán không hợp lệ');
    const rows=await this.db.query(`SELECT o."orderCode",o."createdAt",o.status,o."salesChannel",o."paymentMethod",o.total,coalesce(string_agg(coalesce(oi."productNameSnapshot",p.name)||' x'||oi.quantity,', ' ORDER BY oi.id),'') items FROM orders o LEFT JOIN order_items oi ON oi."orderId"=o.id LEFT JOIN products p ON p.id=oi."productId" WHERE ($1::date IS NULL OR o."createdAt">=($1::date AT TIME ZONE 'Asia/Ho_Chi_Minh')) AND ($2::date IS NULL OR o."createdAt"<(($2::date+interval '1 day') AT TIME ZONE 'Asia/Ho_Chi_Minh')) AND ($3::varchar IS NULL OR o."salesChannel"=$3) GROUP BY o.id ORDER BY o."createdAt" DESC`,[from??null,to??null,channel??null]);
    const escape=(value:string|number|null)=>{const raw=String(value??'');const safe=/^[=+\-@]/.test(raw)?`'${raw}`:raw;return `"${safe.replaceAll('"','""')}"`;};
    return '\uFEFFMã đơn,Thời gian,Trạng thái,Kênh,Thanh toán,Món,Tổng VND\r\n'+rows.map((row:{orderCode:string;createdAt:string;status:string;salesChannel:string;paymentMethod:string|null;items:string;total:number})=>[row.orderCode,new Date(row.createdAt).toLocaleString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}),row.status,row.salesChannel,row.paymentMethod,row.items,row.total].map(escape).join(',')).join('\r\n');
  }
  @Post('shifts/open') async openShift(@Req() req: Request & {user:{id:number;role:string}},@Body() b:{openingCash:number}) { this.role(req); await this.assertPermission(req, 'STAFF_SHIFT'); const open=await this.db.query('SELECT id FROM register_shifts WHERE "staffId"=$1 AND closed_at IS NULL',[req.user.id]); if(open.length) throw new BadRequestException('Bạn đang có ca mở'); return (await this.db.query('INSERT INTO register_shifts("staffId",opening_cash) VALUES($1,$2) RETURNING *',[req.user.id,b.openingCash]))[0]; }
  @Post('shifts/close') async closeShift(@Req() req: Request & {user:{id:number;role:string}},@Body() b:{countedCash:number}) { this.role(req); await this.assertPermission(req, 'STAFF_SHIFT'); const shift=(await this.db.query('SELECT * FROM register_shifts WHERE "staffId"=$1 AND closed_at IS NULL ORDER BY id DESC LIMIT 1',[req.user.id]))[0]; if(!shift) throw new BadRequestException('Không có ca đang mở'); const cash=Number((await this.db.query(`SELECT coalesce(sum(amount) FILTER(WHERE direction='IN' AND "paymentMethod"='Tiền mặt'),0)-coalesce(sum(amount) FILTER(WHERE direction='OUT' AND "paymentMethod"='Tiền mặt'),0) n FROM cash_entries WHERE "actorId"=$1 AND created_at >= $2`,[req.user.id,shift.opened_at]))[0].n); return (await this.db.query('UPDATE register_shifts SET closing_cash=$2,counted_cash=$3,variance=$3::integer-($2::integer+$4::integer),closed_at=now() WHERE id=$1 RETURNING *',[shift.id,cash,b.countedCash,shift.opening_cash]))[0]; }
  private async assertPermission(req:Request & {user:{id:number;role:string}},key:string){ if(req.user.role==='OWNER')return; const rows=await this.db.query('SELECT enabled FROM role_permissions WHERE role=$1 AND permission_key=$2',[req.user.role,key]); if(!rows[0]?.enabled)throw new ForbiddenException('Quyền thao tác này đang bị chủ quán tắt'); }
  private async audit(actorId:number,action:string,entity:string,entityId:string,details:unknown){await this.db.query('INSERT INTO audit_logs("actorId",action,entity,"entityId",details) VALUES($1,$2,$3,$4,$5)',[actorId,action,entity,entityId,JSON.stringify(details)]);}
}
