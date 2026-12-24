import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Aligns Prisma-owned products with TypeORM metadata and repairs the built-in promotion. */
export class RepairProductCategoryAndPromotion1802000000000 implements MigrationInterface {
  name = 'RepairProductCategoryAndPromotion1802000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE products DROP CONSTRAINT IF EXISTS "FK_products_category"',
    );
    await queryRunner.query(
      `INSERT INTO promotions(code,discount_percent,discount_amount,is_active,starts_at,ends_at)
       VALUES ('BREW10',10,0,true,NULL,NULL)
       ON CONFLICT (code) DO UPDATE SET discount_percent=10,discount_amount=0,
       is_active=true,starts_at=NULL,ends_at=NULL`,
    );
  }

  async down(): Promise<void> {
    // Keep the repaired promotion and category data when rolling back application code.
  }
}
