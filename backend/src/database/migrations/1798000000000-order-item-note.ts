import type { MigrationInterface, QueryRunner } from 'typeorm';

export class OrderItemNote1798000000000 implements MigrationInterface {
  name = 'OrderItemNote1798000000000';

  async up(q: QueryRunner) {
    await q.query(`ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "note" character varying(200) NOT NULL DEFAULT ''`);
  }

  async down(q: QueryRunner) {
    await q.query(`ALTER TABLE "order_items" DROP COLUMN "note"`);
  }
}
