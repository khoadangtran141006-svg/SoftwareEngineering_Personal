import type { MigrationInterface, QueryRunner } from 'typeorm';

export class StoreManagement1801000000000 implements MigrationInterface {
  name = 'StoreManagement1801000000000';
  async up(q: QueryRunner) {
    const sql = [
      `CREATE TABLE IF NOT EXISTS categories (id SERIAL PRIMARY KEY, name varchar(80) NOT NULL UNIQUE, slug varchar(80) NOT NULL UNIQUE, is_active boolean NOT NULL DEFAULT true, sort_order integer NOT NULL DEFAULT 0)`,
      `DO $$ BEGIN ALTER TABLE products ADD CONSTRAINT "FK_products_category" FOREIGN KEY ("categoryId") REFERENCES categories(id) ON DELETE SET NULL; EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
      `INSERT INTO categories(name,slug) VALUES ('Cà phê','coffee'),('Trà','tea'),('Trà sữa','milk-tea') ON CONFLICT DO NOTHING`,
      `UPDATE products SET "categoryId"=c.id FROM categories c WHERE products.category=c.slug AND products."categoryId" IS NULL`,
      `CREATE TABLE IF NOT EXISTS product_sizes (id SERIAL PRIMARY KEY, "productId" integer NOT NULL REFERENCES products(id) ON DELETE CASCADE, code varchar(12) NOT NULL, name varchar(40) NOT NULL, price integer NOT NULL CHECK(price>=0), is_active boolean NOT NULL DEFAULT true, UNIQUE("productId",code))`,
      `INSERT INTO product_sizes("productId",code,name,price) SELECT p.id,s.code,s.name,p.price+s.extra FROM products p CROSS JOIN (VALUES ('S','Nhỏ',0),('M','Vừa',5000),('L','Lớn',10000)) s(code,name,extra) ON CONFLICT DO NOTHING`,
      `CREATE TABLE IF NOT EXISTS toppings (id SERIAL PRIMARY KEY, name varchar(80) NOT NULL UNIQUE, price integer NOT NULL CHECK(price>=0), is_active boolean NOT NULL DEFAULT true)`,
      `INSERT INTO toppings(name,price) VALUES ('Trân châu',5000),('Kem cheese',8000),('Espresso',10000) ON CONFLICT DO NOTHING`,
      `CREATE TABLE IF NOT EXISTS product_toppings ("productId" integer NOT NULL REFERENCES products(id) ON DELETE CASCADE, "toppingId" integer NOT NULL REFERENCES toppings(id) ON DELETE CASCADE, PRIMARY KEY("productId","toppingId"))`,
      `INSERT INTO product_toppings SELECT p.id,t.id FROM products p CROSS JOIN toppings t ON CONFLICT DO NOTHING`,
      `CREATE TABLE IF NOT EXISTS promotions (id SERIAL PRIMARY KEY, code varchar(40) NOT NULL UNIQUE, discount_percent integer NOT NULL DEFAULT 0 CHECK(discount_percent BETWEEN 0 AND 100), discount_amount integer NOT NULL DEFAULT 0, starts_at timestamptz, ends_at timestamptz, is_active boolean NOT NULL DEFAULT true)`,
      `INSERT INTO promotions(code,discount_percent) VALUES ('BREW10',10) ON CONFLICT DO NOTHING`,
      `ALTER TABLE order_items ADD COLUMN IF NOT EXISTS "productNameSnapshot" varchar(120)`,
      `ALTER TABLE order_items ADD COLUMN IF NOT EXISTS "sizeNameSnapshot" varchar(40)`,
      `ALTER TABLE order_items ADD COLUMN IF NOT EXISTS "unitPriceSnapshot" integer`,
      `ALTER TABLE order_items ADD COLUMN IF NOT EXISTS "toppingSnapshots" jsonb NOT NULL DEFAULT '[]'`,
      `ALTER TABLE order_items ALTER COLUMN size TYPE varchar(12)`,
      `UPDATE order_items oi SET "productNameSnapshot"=p.name, "sizeNameSnapshot"=oi.size, "unitPriceSnapshot"=CASE WHEN oi.quantity>0 THEN oi."lineTotal"/oi.quantity ELSE p.price END FROM products p WHERE p.id=oi."productId" AND oi."productNameSnapshot" IS NULL`,
      `CREATE TABLE IF NOT EXISTS ingredients (id SERIAL PRIMARY KEY,name varchar(100) NOT NULL UNIQUE,purchase_unit varchar(20) NOT NULL,usage_unit varchar(20) NOT NULL,conversion_factor numeric(14,4) NOT NULL CHECK(conversion_factor>0),stock numeric(14,4) NOT NULL DEFAULT 0,warning_threshold numeric(14,4) NOT NULL DEFAULT 0,is_active boolean NOT NULL DEFAULT true)`,
      `ALTER TABLE ingredients ADD COLUMN IF NOT EXISTS average_cost integer NOT NULL DEFAULT 0`,
      `CREATE TABLE IF NOT EXISTS recipes (id SERIAL PRIMARY KEY,"productId" integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,size_code varchar(12) NOT NULL DEFAULT '*',is_active boolean NOT NULL DEFAULT true,UNIQUE("productId",size_code))`,
      `CREATE TABLE IF NOT EXISTS recipe_items ("recipeId" integer NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,"ingredientId" integer NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,quantity numeric(14,4) NOT NULL CHECK(quantity>0),PRIMARY KEY("recipeId","ingredientId"))`,
      `CREATE TABLE IF NOT EXISTS topping_recipes ("toppingId" integer NOT NULL REFERENCES toppings(id) ON DELETE CASCADE,"ingredientId" integer NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,quantity numeric(14,4) NOT NULL CHECK(quantity>0),PRIMARY KEY("toppingId","ingredientId"))`,
      `CREATE TABLE IF NOT EXISTS stock_movements(id BIGSERIAL PRIMARY KEY,"ingredientId" integer NOT NULL REFERENCES ingredients(id),kind varchar(24) NOT NULL,quantity numeric(14,4) NOT NULL,unit_cost integer NOT NULL DEFAULT 0,reference_type varchar(40),reference_id varchar(80),note text NOT NULL DEFAULT '',"actorId" integer REFERENCES users(id) ON DELETE SET NULL,created_at timestamptz NOT NULL DEFAULT now())`,
      `CREATE TABLE IF NOT EXISTS purchase_receipts(id BIGSERIAL PRIMARY KEY,supplier varchar(160) NOT NULL DEFAULT '',total integer NOT NULL DEFAULT 0,"actorId" integer REFERENCES users(id) ON DELETE SET NULL,created_at timestamptz NOT NULL DEFAULT now())`,
      `CREATE TABLE IF NOT EXISTS purchase_receipt_items(id BIGSERIAL PRIMARY KEY,"receiptId" bigint NOT NULL REFERENCES purchase_receipts(id) ON DELETE CASCADE,"ingredientId" integer NOT NULL REFERENCES ingredients(id),quantity numeric(14,4) NOT NULL,unit_cost integer NOT NULL,usage_quantity numeric(14,4) NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS cash_entries(id BIGSERIAL PRIMARY KEY,direction varchar(8) NOT NULL CHECK(direction IN ('IN','OUT')),category varchar(32) NOT NULL,amount integer NOT NULL CHECK(amount>=0),description text NOT NULL DEFAULT '',"paymentMethod" varchar(30),"receiptId" bigint REFERENCES purchase_receipts(id) ON DELETE SET NULL,"actorId" integer REFERENCES users(id) ON DELETE SET NULL,created_at timestamptz NOT NULL DEFAULT now())`,
      `CREATE TABLE IF NOT EXISTS register_shifts(id BIGSERIAL PRIMARY KEY,"staffId" integer NOT NULL REFERENCES users(id),opening_cash integer NOT NULL,closing_cash integer,counted_cash integer,variance integer,opened_at timestamptz NOT NULL DEFAULT now(),closed_at timestamptz)`,
      `CREATE TABLE IF NOT EXISTS audit_logs(id BIGSERIAL PRIMARY KEY,"actorId" integer REFERENCES users(id) ON DELETE SET NULL,action varchar(80) NOT NULL,entity varchar(80) NOT NULL,"entityId" varchar(80),details jsonb NOT NULL DEFAULT '{}',created_at timestamptz NOT NULL DEFAULT now())`,
      `CREATE TABLE IF NOT EXISTS store_settings(key varchar(80) PRIMARY KEY,value text NOT NULL,updated_at timestamptz NOT NULL DEFAULT now())`,
    ];
    for (const statement of sql) await q.query(statement);
    await q.query(`INSERT INTO products(name,category,price,"imageUrl",stock,"categoryId") SELECT 'Matcha latte đá','milk-tea',45000,'/images/matcha-latte.jpg',0,id FROM categories WHERE slug='milk-tea' AND NOT EXISTS(SELECT 1 FROM products WHERE name='Matcha latte đá')`);
    await q.query(`INSERT INTO product_sizes("productId",code,name,price) SELECT p.id,s.code,s.name,p.price+s.extra FROM products p CROSS JOIN (VALUES ('S','Nhỏ',0),('M','Vừa',5000),('L','Lớn',10000)) s(code,name,extra) WHERE p.name='Matcha latte đá' ON CONFLICT DO NOTHING`);
    const ingredients = [
      ['Bột cà phê','kg','g',1000],['Nước đường','chai','ml',1000],['Sữa đặc','lon','ml',380],['Sữa tươi không đường','hộp','ml',1000],['Trà túi lọc đào','hộp','gói',20],['Siro đào','chai','ml',750],['Nước cốt chanh/tắc','chai','ml',500],['Đào ngâm','lon','lát',20],['Bột matcha','hộp','g',100],['Trà đen','kg','g',1000],['Bột béo','kg','g',1000]
    ] as const;
    for (const [name,purchase,usage,factor] of ingredients) await q.query(`INSERT INTO ingredients(name,purchase_unit,usage_unit,conversion_factor) VALUES($1,$2,$3,$4) ON CONFLICT(name) DO NOTHING`,[name,purchase,usage,factor]);
    const recipes: Array<[string, Array<[string,number]>]> = [
      ['Cà phê đen đá',[['Bột cà phê',25],['Nước đường',12]]],
      ['Cà phê sữa đá',[['Bột cà phê',25],['Sữa đặc',28]]],
      ['Bạc xỉu đá',[['Bột cà phê',12],['Sữa đặc',30],['Sữa tươi không đường',65]]],
      ['Trà đào',[['Trà túi lọc đào',1],['Siro đào',20],['Nước đường',22],['Nước cốt chanh/tắc',10],['Đào ngâm',3]]],
      ['Matcha latte đá',[['Bột matcha',3.5],['Nước đường',18],['Sữa tươi không đường',120]]],
      ['Trà sữa truyền thống',[['Trà đen',6],['Bột béo',22],['Nước đường',20],['Sữa tươi không đường',40]]],
    ];
    for(const [productName, items] of recipes){
      const aliases: Record<string,string> = {'Cà phê đen đá':'Cà phê đen','Cà phê sữa đá':'Cà phê sữa','Bạc xỉu đá':'Bạc xỉu','Trà sữa truyền thống':'Trà sữa'};
      const products = await q.query(`SELECT id FROM products WHERE name=$1 OR name=$2 ORDER BY id LIMIT 1`,[productName,aliases[productName] ?? productName]);
      if(!products[0]) continue;
      const recipe = (await q.query(`INSERT INTO recipes("productId",size_code) VALUES($1,'*') ON CONFLICT("productId",size_code) DO UPDATE SET is_active=true RETURNING id`,[products[0].id]))[0];
      for(const [ingredientName,amount] of items) await q.query(`INSERT INTO recipe_items("recipeId","ingredientId",quantity) SELECT $1,id,$3 FROM ingredients WHERE name=$2 ON CONFLICT("recipeId","ingredientId") DO UPDATE SET quantity=excluded.quantity`,[recipe.id,ingredientName,amount]);
    }
  }
  async down(q: QueryRunner) {
    for (const table of ['store_settings','audit_logs','register_shifts','cash_entries','purchase_receipt_items','purchase_receipts','stock_movements','topping_recipes','recipe_items','recipes','ingredients','promotions','product_toppings','toppings','product_sizes','categories']) await q.query(`DROP TABLE IF EXISTS "${table}" CASCADE`);
    for (const column of ['toppingSnapshots','unitPriceSnapshot','sizeNameSnapshot','productNameSnapshot']) await q.query(`ALTER TABLE order_items DROP COLUMN IF EXISTS "${column}"`);
  }
}
