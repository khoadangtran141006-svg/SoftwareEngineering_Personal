import { OrderItemNote1798000000000 } from './migrations/1798000000000-order-item-note.js';
import type { ConfigService } from '@nestjs/config';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';

import { InitialSchema1760000000000 } from './migrations/1760000000000-initial-schema.js';
import { AccountRoles1800000000000 } from './migrations/1800000000000-account-roles.js';
import { StoreManagement1801000000000 } from './migrations/1801000000000-store-management.js';
import { RepairProductCategoryAndPromotion1802000000000 } from './migrations/1802000000000-repair-product-category-and-promotion.js';
import { StaffPin1803000000000 } from './migrations/1803000000000-staff-pin.js';
import { SalesChannelsAndShiftLinks1804000000000 } from './migrations/1804000000000-sales-channels-and-shift-links.js';
import { OwnerOperations1805000000000 } from './migrations/1805000000000-owner-operations.js';
import { SheetsOutbox1806000000000 } from './migrations/1806000000000-sheets-outbox.js';
import { QrPaymentsAndSoftDelete1807000000000 } from './migrations/1807000000000-qr-payments-and-soft-delete.js';
import { RepairOrderPaymentReferenceConstraint1809000000000 } from './migrations/1809000000000-repair-order-payment-reference-constraint.js';
import { OrderCreatedAtTimestamptz1810000000000 } from './migrations/1810000000000-order-created-at-timestamptz.js';
import { MenuImages1811000000000 } from './migrations/1811000000000-menu-images.js';

/** Danh sách migration của các bảng do TypeORM quản lý (bảng products do Prisma quản lý). */
export const TYPEORM_MIGRATIONS = [InitialSchema1760000000000, OrderItemNote1798000000000, AccountRoles1800000000000, StoreManagement1801000000000, RepairProductCategoryAndPromotion1802000000000, StaffPin1803000000000, SalesChannelsAndShiftLinks1804000000000, OwnerOperations1805000000000, SheetsOutbox1806000000000, QrPaymentsAndSoftDelete1807000000000, RepairOrderPaymentReferenceConstraint1809000000000, OrderCreatedAtTimestamptz1810000000000, MenuImages1811000000000];

/**
 * Cấu hình kết nối TypeORM.
 * - Có DB_HOST: dùng các biến DB_* riêng lẻ (Docker Compose, máy phát triển).
 * - Không có DB_HOST: dùng DATABASE_URL (dịch vụ PostgreSQL trên máy chủ thật).
 * - DB_SSL=true: bật SSL (nhiều dịch vụ PostgreSQL trên mạng yêu cầu).
 * Không còn dùng `synchronize`: lược đồ thay đổi qua migration, tự chạy khi khởi động.
 */
export function buildTypeOrmOptions(config: ConfigService): TypeOrmModuleOptions {
  const host = config.get<string>('DB_HOST');
  const connection = host
    ? {
        host,
        port: Number(config.get<string>('DB_PORT', '5432')),
        username: config.get<string>('DB_USERNAME'),
        password: config.get<string>('DB_PASSWORD'),
        database: config.get<string>('DB_NAME'),
      }
    : { url: config.getOrThrow<string>('DATABASE_URL') };

  return {
    type: 'postgres',
    ...connection,
    ...(config.get<string>('DB_SSL') === 'true' ? { ssl: { rejectUnauthorized: false } } : {}),
    autoLoadEntities: true,
    synchronize: false,
    migrations: TYPEORM_MIGRATIONS,
    migrationsRun: true,
  };
}
