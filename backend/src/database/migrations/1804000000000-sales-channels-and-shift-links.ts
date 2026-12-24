import type { MigrationInterface, QueryRunner } from 'typeorm';

export class SalesChannelsAndShiftLinks1804000000000 implements MigrationInterface {
  name = 'SalesChannelsAndShiftLinks1804000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "salesChannel" varchar(20) NOT NULL DEFAULT \'ONLINE\'');
    await queryRunner.query('ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "staffId" integer');
    await queryRunner.query('ALTER TABLE cash_entries ADD COLUMN IF NOT EXISTS order_id integer');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS "IDX_orders_staffId_createdAt" ON "orders" ("staffId", "createdAt")');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS "IDX_cash_entries_actor_createdAt" ON cash_entries ("actorId", created_at)');
    await queryRunner.query(`UPDATE cash_entries c SET order_id=o.id FROM orders o WHERE c.order_id IS NULL AND c.description IN ('Thu đơn ' || o."orderCode", 'Hoàn đơn ' || o."orderCode")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_cash_entries_actor_createdAt"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_orders_staffId_createdAt"');
    await queryRunner.query('ALTER TABLE cash_entries DROP COLUMN IF EXISTS order_id');
    await queryRunner.query('ALTER TABLE "orders" DROP COLUMN IF EXISTS "staffId"');
    await queryRunner.query('ALTER TABLE "orders" DROP COLUMN IF EXISTS "salesChannel"');
  }
}
