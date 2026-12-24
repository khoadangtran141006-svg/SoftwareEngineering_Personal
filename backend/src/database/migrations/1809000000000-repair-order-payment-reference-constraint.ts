import type { MigrationInterface, QueryRunner } from 'typeorm';

export class RepairOrderPaymentReferenceConstraint1809000000000 implements MigrationInterface {
  name = 'RepairOrderPaymentReferenceConstraint1809000000000';

  async up(queryRunner: QueryRunner) {
    await queryRunner.query('DROP INDEX IF EXISTS uq_orders_payment_reference');
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conrelid = 'orders'::regclass
            AND conname = 'UQ_0fd0d909c78f8efa1fb47d0c91c'
        ) THEN
          ALTER TABLE orders
          ADD CONSTRAINT "UQ_0fd0d909c78f8efa1fb47d0c91c" UNIQUE (payment_reference);
        END IF;
      END
      $$
    `);
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('ALTER TABLE orders DROP CONSTRAINT IF EXISTS "UQ_0fd0d909c78f8efa1fb47d0c91c"');
    await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_payment_reference ON orders(payment_reference)');
  }
}
