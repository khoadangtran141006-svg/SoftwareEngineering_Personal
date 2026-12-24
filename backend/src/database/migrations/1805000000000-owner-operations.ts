import type { MigrationInterface, QueryRunner } from 'typeorm';

export class OwnerOperations1805000000000 implements MigrationInterface {
  name = 'OwnerOperations1805000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS role_permissions (role varchar(20) NOT NULL, permission_key varchar(40) NOT NULL, enabled boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(role,permission_key))`);
    await queryRunner.query(`INSERT INTO role_permissions(role,permission_key,enabled) VALUES ('OWNER','STAFF_SALES',true),('OWNER','STAFF_KITCHEN',true),('OWNER','STAFF_SHIFT',true),('STAFF','STAFF_SALES',true),('STAFF','STAFF_KITCHEN',true),('STAFF','STAFF_SHIFT',true) ON CONFLICT(role,permission_key) DO NOTHING`);
    await queryRunner.query(`INSERT INTO ingredients(name,purchase_unit,usage_unit,conversion_factor,warning_threshold) VALUES ('Ly nhựa 500ml','cái','cái',1,100),('Ống hút','bịch','cái',100,100) ON CONFLICT(name) DO NOTHING`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM ingredients WHERE name IN ('Ly nhựa 500ml','Ống hút') AND stock=0`);
    await queryRunner.query(`DROP TABLE IF EXISTS role_permissions`);
  }
}
