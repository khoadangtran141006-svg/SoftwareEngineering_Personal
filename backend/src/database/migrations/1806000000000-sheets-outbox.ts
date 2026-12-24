import type { MigrationInterface, QueryRunner } from 'typeorm';

export class SheetsOutbox1806000000000 implements MigrationInterface {
  name = 'SheetsOutbox1806000000000';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS sheet_sync_outbox (id bigserial PRIMARY KEY, event_type varchar(40) NOT NULL, payload jsonb NOT NULL, attempts integer NOT NULL DEFAULT 0, next_attempt_at timestamptz NOT NULL DEFAULT now(), synced_at timestamptz, last_error text, created_at timestamptz NOT NULL DEFAULT now())`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_sheet_sync_outbox_pending" ON sheet_sync_outbox(next_attempt_at,id) WHERE synced_at IS NULL`);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_sheet_sync_outbox_pending"`);
    await queryRunner.query(`DROP TABLE IF EXISTS sheet_sync_outbox`);
  }
}
