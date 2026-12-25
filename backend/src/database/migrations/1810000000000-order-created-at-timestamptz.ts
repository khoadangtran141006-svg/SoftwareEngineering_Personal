import type { MigrationInterface, QueryRunner } from 'typeorm';

export class OrderCreatedAtTimestamptz1810000000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of ['orders', 'payments']) {
      const columns: Array<{ data_type: string }> = await queryRunner.query(
        'SELECT data_type FROM information_schema.columns WHERE table_schema=current_schema() AND table_name=$1 AND column_name=$2',
        [table, 'createdAt'],
      );
      if (columns[0]?.data_type !== 'timestamp without time zone') continue;
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "createdAt" TYPE timestamptz USING "createdAt" AT TIME ZONE 'UTC'`,
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of ['orders', 'payments']) {
      const columns: Array<{ data_type: string }> = await queryRunner.query(
        'SELECT data_type FROM information_schema.columns WHERE table_schema=current_schema() AND table_name=$1 AND column_name=$2',
        [table, 'createdAt'],
      );
      if (columns[0]?.data_type !== 'timestamp with time zone') continue;
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "createdAt" TYPE timestamp USING "createdAt" AT TIME ZONE 'UTC'`,
      );
    }
  }
}
