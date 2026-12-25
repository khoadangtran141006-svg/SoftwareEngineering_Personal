import type { ConfigService } from '@nestjs/config';
import { buildTypeOrmOptions } from './typeorm.config.js';

function configFor(values: Record<string, string>): ConfigService {
  return {
    get: (key: string, fallback?: string) => values[key] ?? fallback,
    getOrThrow: (key: string) => {
      const value = values[key];
      if (value === undefined) throw new Error(`Missing config: ${key}`);
      return value;
    },
  } as ConfigService;
}

describe('buildTypeOrmOptions', () => {
  it('enables TLS for hosted PostgreSQL when DB_SSL is true', () => {
    const options = buildTypeOrmOptions(
      configFor({
        DATABASE_URL: 'postgresql://user:pass@db.example/app?sslmode=require',
        DB_SSL: 'true',
      }),
    );

    expect(options.ssl).toEqual({ rejectUnauthorized: false });
    expect(options.url).toBe(
      'postgresql://user:pass@db.example/app?sslmode=require',
    );
  });

  it('does not force TLS for local Docker Compose PostgreSQL', () => {
    const options = buildTypeOrmOptions(
      configFor({
        DB_HOST: 'postgres',
        DB_PORT: '5432',
        DB_USERNAME: 'postgres',
        DB_PASSWORD: 'postgres',
        DB_NAME: 'brewlite_db',
        DB_SSL: 'false',
      }),
    );

    expect(options.ssl).toBeUndefined();
    expect(options.host).toBe('postgres');
  });
});
