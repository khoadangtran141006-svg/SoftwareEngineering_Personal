import type { MigrationInterface, QueryRunner } from 'typeorm';

export class QrPaymentsAndSoftDelete1807000000000 implements MigrationInterface {
  name = 'QrPaymentsAndSoftDelete1807000000000';

  async up(queryRunner: QueryRunner) {
    await queryRunner.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS deleted_at timestamptz');
    await queryRunner.query('ALTER TABLE toppings ADD COLUMN IF NOT EXISTS deleted_at timestamptz');
    await queryRunner.query('ALTER TABLE promotions ADD COLUMN IF NOT EXISTS deleted_at timestamptz');

    await queryRunner.query('ALTER TABLE toppings DROP CONSTRAINT IF EXISTS toppings_name_key');
    await queryRunner.query('ALTER TABLE promotions DROP CONSTRAINT IF EXISTS promotions_code_key');
    await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS uq_toppings_active_name ON toppings(name) WHERE deleted_at IS NULL');
    await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS uq_promotions_active_code ON promotions(code) WHERE deleted_at IS NULL');

    await queryRunner.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_reference varchar(32)');
    await queryRunner.query("UPDATE orders SET payment_reference='BI' || id::text WHERE payment_reference IS NULL");
    await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_payment_reference ON orders(payment_reference)');

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS sepay_transactions (
        id bigserial PRIMARY KEY,
        transaction_id varchar(120) NOT NULL UNIQUE,
        gateway varchar(80),
        account_number varchar(80),
        transfer_type varchar(12),
        content text NOT NULL DEFAULT '',
        reference_code varchar(120),
        transfer_amount bigint,
        description text NOT NULL DEFAULT '',
        transaction_date timestamptz,
        payload jsonb NOT NULL DEFAULT '{}',
        outcome varchar(32) NOT NULL DEFAULT 'RECEIVED',
        order_id integer REFERENCES orders(id) ON DELETE SET NULL,
        resolved_at timestamptz,
        resolution_note text,
        resolved_by integer REFERENCES users(id) ON DELETE SET NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query('CREATE INDEX IF NOT EXISTS idx_sepay_unresolved ON sepay_transactions(created_at DESC) WHERE resolved_at IS NULL');
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('DROP TABLE IF EXISTS sepay_transactions');
    await queryRunner.query('DROP INDEX IF EXISTS uq_orders_payment_reference');
    await queryRunner.query('ALTER TABLE orders DROP COLUMN IF EXISTS payment_reference');
    await queryRunner.query('DROP INDEX IF EXISTS uq_promotions_active_code');
    await queryRunner.query('DROP INDEX IF EXISTS uq_toppings_active_name');
    await queryRunner.query('ALTER TABLE promotions DROP COLUMN IF EXISTS deleted_at');
    await queryRunner.query('ALTER TABLE toppings DROP COLUMN IF EXISTS deleted_at');
    await queryRunner.query('ALTER TABLE products DROP COLUMN IF EXISTS deleted_at');
  }
}
