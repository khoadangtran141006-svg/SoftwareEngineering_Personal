import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Adds staff code/PIN authentication without deleting existing account data. */
export class StaffPin1803000000000 implements MigrationInterface {
  name = 'StaffPin1803000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL');
    await queryRunner.query('ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "staffCode" varchar(24)');
    await queryRunner.query('ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pinHash" varchar(255)');
    await queryRunner.query('ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "failedPinAttempts" integer NOT NULL DEFAULT 0');
    await queryRunner.query('ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pinLockedUntil" timestamp');
    await queryRunner.query('ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "mustChangePin" boolean NOT NULL DEFAULT false');
    await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS "IDX_users_staffCode" ON "users" ("staffCode") WHERE "staffCode" IS NOT NULL');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_users_staffCode"');
    await queryRunner.query('ALTER TABLE "users" DROP COLUMN IF EXISTS "mustChangePin"');
    await queryRunner.query('ALTER TABLE "users" DROP COLUMN IF EXISTS "pinLockedUntil"');
    await queryRunner.query('ALTER TABLE "users" DROP COLUMN IF EXISTS "failedPinAttempts"');
    await queryRunner.query('ALTER TABLE "users" DROP COLUMN IF EXISTS "pinHash"');
    await queryRunner.query('ALTER TABLE "users" DROP COLUMN IF EXISTS "staffCode"');
  }
}
