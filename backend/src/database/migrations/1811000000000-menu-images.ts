import type { MigrationInterface, QueryRunner } from 'typeorm';

export class MenuImages1811000000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "menu_images" (
        "filename" varchar(41) PRIMARY KEY,
        "content_type" varchar(20) NOT NULL CHECK ("content_type" IN ('image/jpeg', 'image/png', 'image/webp')),
        "image_data" bytea NOT NULL CHECK (octet_length("image_data") <= 5242880),
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "menu_images"');
  }
}
