import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AccountRoles1800000000000 implements MigrationInterface {
  name = 'AccountRoles1800000000000';
  async up(q: QueryRunner) {
    await q.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "isActive" boolean NOT NULL DEFAULT true`);
    await q.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "mustChangePassword" boolean NOT NULL DEFAULT false`);
    await q.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP NOT NULL DEFAULT now()`);
  }
  async down(q: QueryRunner) {
    await q.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "updatedAt"`);
    await q.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "mustChangePassword"`);
    await q.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "isActive"`);
  }
}
