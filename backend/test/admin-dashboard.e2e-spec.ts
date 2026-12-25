import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AdminController } from '../src/admin/admin.controller.js';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard.js';
import { TYPEORM_MIGRATIONS } from '../src/database/typeorm.config.js';
import { Order } from '../src/orders/entities/order.entity.js';
import { OrderItem } from '../src/orders/entities/order-item.entity.js';
import { Payment } from '../src/payments/entities/payment.entity.js';
import { Product } from '../src/products/entities/product.entity.js';
import { User } from '../src/users/entities/user.entity.js';

type PaidFixture = {
  orderId: number;
  amount: number;
  paidAt: Date;
  status: string;
  quantity: number;
};

describe('Owner dashboard and staff shift reports (PostgreSQL test database)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let productId: number;
  let staffId: number;
  let anotherStaffId: number;
  let windows: { now: Date; today: Date; week: Date; month: Date };
  let fixtures: PaidFixture[];

  async function createOrder(options: {
    code: string;
    status: string;
    amount: number;
    channel?: 'ONLINE' | 'IN_STORE';
    paidAt: Date;
    actorId?: number | null;
    quantity?: number;
  }) {
    const [order] = await dataSource.query(
      `INSERT INTO orders("orderCode",status,total,"salesChannel","paymentMethod","createdAt")
       VALUES($1,$2,$3,$4,'VietQR MBBank',$5) RETURNING id`,
      [options.code, options.status, options.amount, options.channel ?? 'ONLINE', options.paidAt],
    ) as Array<{ id: number }>;
    await dataSource.query(
      `INSERT INTO cash_entries(direction,category,amount,description,"paymentMethod","actorId",order_id,created_at)
       VALUES('IN','ORDER',$1,$2,'VietQR MBBank',$3,$4,$5)`,
      [options.amount, `dashboard-e2e:${options.code}`, options.actorId ?? null, order.id, options.paidAt],
    );
    if (options.quantity) {
      await dataSource.query(
        `INSERT INTO order_items("orderId","productId",size,"productNameSnapshot","sizeNameSnapshot","unitPriceSnapshot",quantity,"lineTotal")
         VALUES($1,$2,'M','Dashboard test drink','Vừa',$3,$4,$5)`,
        [order.id, productId, options.amount, options.quantity, options.amount],
      );
    }
    return order.id as number;
  }

  beforeAll(async () => {
    const database = process.env.TEST_DB_NAME ?? 'brewlite_test';
    if (database !== 'brewlite_test') {
      throw new Error(`Refusing destructive E2E setup for non-test database "${database}".`);
    }

    dataSource = new DataSource({
      type: 'postgres',
      host: process.env.TEST_DB_HOST ?? 'localhost',
      port: Number(process.env.TEST_DB_PORT ?? 5433),
      username: process.env.TEST_DB_USER ?? 'postgres',
      password: process.env.TEST_DB_PASSWORD ?? 'postgres',
      database,
      entities: [User, Product, Order, OrderItem, Payment],
      migrations: TYPEORM_MIGRATIONS,
      dropSchema: true,
      synchronize: true,
    });
    await dataSource.initialize();
    await dataSource.runMigrations();

    const [clock] = await dataSource.query(`
      SELECT now() AS now_at,
        date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh' AS today_start,
        date_trunc('week', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh' AS week_start,
        date_trunc('month', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh' AS month_start
    `) as Array<{ now_at: Date; today_start: Date; week_start: Date; month_start: Date }>;
    windows = {
      now: new Date(clock.now_at),
      today: new Date(clock.today_start),
      week: new Date(clock.week_start),
      month: new Date(clock.month_start),
    };

    const [product] = await dataSource.query(
      `INSERT INTO products(name,category,price,"imageUrl") VALUES('Dashboard test drink','test',10000,'') RETURNING id`,
    ) as Array<{ id: number }>;
    productId = Number(product.id);

    const [staff] = await dataSource.query(
      `INSERT INTO users(name,"passwordHash",role) VALUES('Dashboard shift staff','test','STAFF') RETURNING id`,
    ) as Array<{ id: number }>;
    const [anotherStaff] = await dataSource.query(
      `INSERT INTO users(name,"passwordHash",role) VALUES('Other shift staff','test','STAFF') RETURNING id`,
    ) as Array<{ id: number }>;
    staffId = Number(staff.id);
    anotherStaffId = Number(anotherStaff.id);

    fixtures = [];
    const paidRows = [
      { amount: 10101, paidAt: windows.today, status: 'PAID', quantity: 2, channel: 'ONLINE' as const },
      { amount: 20202, paidAt: new Date(windows.today.getTime() - 1000), status: 'PAID', quantity: 3, channel: 'IN_STORE' as const },
      { amount: 30303, paidAt: new Date(windows.week.getTime() - 1000), status: 'PAID', quantity: 4, channel: 'ONLINE' as const },
      { amount: 40404, paidAt: new Date(windows.month.getTime() - 1000), status: 'PAID', quantity: 5, channel: 'IN_STORE' as const },
      { amount: 50005, paidAt: windows.today, status: 'CANCELLED', quantity: 99, channel: 'ONLINE' as const },
      { amount: 60006, paidAt: windows.today, status: 'PENDING', quantity: 88, channel: 'ONLINE' as const },
    ];
    for (let index = 0; index < paidRows.length; index += 1) {
      const fixture = paidRows[index];
      const orderId = await createOrder({
        ...fixture,
        code: `DASHBOARD-E2E-${index}`,
        quantity: fixture.quantity,
      });
      if (fixture.status === 'PAID') {
        fixtures.push({ orderId, amount: fixture.amount, paidAt: fixture.paidAt, status: fixture.status, quantity: fixture.quantity });
      }
      if (fixture.status === 'CANCELLED') {
        await dataSource.query(
          `INSERT INTO cash_entries(direction,category,amount,description,"paymentMethod",order_id,created_at)
           VALUES('OUT','REFUND',$1,'dashboard-e2e:refund','VietQR MBBank',$2,$3)`,
          [fixture.amount, orderId, fixture.paidAt],
        );
      }
    }

    const shiftOpenedAt = new Date(windows.now.getTime() - 2 * 60 * 60 * 1000);
    await dataSource.query(
      `INSERT INTO register_shifts("staffId",opening_cash,opened_at) VALUES($1,50000,$2)`,
      [staffId, shiftOpenedAt],
    );
    const inShiftAt = new Date(windows.now.getTime() - 60 * 60 * 1000);
    const shiftOrders = [
      { code: 'SHIFT-ONLINE', amount: 25000, channel: 'ONLINE' as const, paidAt: inShiftAt, actorId: staffId },
      { code: 'SHIFT-COUNTER', amount: 15000, channel: 'IN_STORE' as const, paidAt: inShiftAt, actorId: staffId },
      { code: 'SHIFT-CASH', amount: 10000, channel: 'IN_STORE' as const, paidAt: inShiftAt, actorId: staffId },
      { code: 'SHIFT-OTHER-STAFF', amount: 80000, channel: 'ONLINE' as const, paidAt: inShiftAt, actorId: anotherStaffId },
      { code: 'SHIFT-OUTSIDE', amount: 70000, channel: 'ONLINE' as const, paidAt: new Date(shiftOpenedAt.getTime() - 1000), actorId: staffId },
    ];
    for (const shiftOrder of shiftOrders) {
      const orderId = await createOrder({ ...shiftOrder, status: 'PAID' });
      fixtures.push({ orderId, amount: shiftOrder.amount, paidAt: shiftOrder.paidAt, status: 'PAID', quantity: 0 });
    }
    await dataSource.query(
      `INSERT INTO cash_entries(direction,category,amount,description,"paymentMethod","actorId",created_at)
       VALUES('IN','OTHER',90000,'not an order','Chuyển khoản',$1,$2)`,
      [staffId, inShiftAt],
    );
    await dataSource.query(
      `UPDATE cash_entries SET "paymentMethod"='Chuyển khoản'
       WHERE order_id=(SELECT id FROM orders WHERE "orderCode"='SHIFT-COUNTER')`,
    );
    await dataSource.query(
      `UPDATE cash_entries SET "paymentMethod"='Tiền mặt'
       WHERE order_id=(SELECT id FROM orders WHERE "orderCode"='SHIFT-CASH')`,
    );

    const moduleRef = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [{ provide: DataSource, useValue: dataSource }],
    }).overrideGuard(JwtAuthGuard).useValue({
      canActivate: (context: { switchToHttp: () => { getRequest: () => { headers: Record<string, string>; user?: unknown } } }) => {
        const req = context.switchToHttp().getRequest();
        const role = req.headers['x-test-role'] ?? 'CUSTOMER';
        req.user = { id: role === 'STAFF' ? staffId : 1, role };
        return true;
      },
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  }, 30000);

  afterAll(async () => {
    if (app) await app.close();
    if (dataSource?.isInitialized) await dataSource.destroy();
  });

  it.each([
    ['today', 'today'],
    ['week', 'week'],
    ['month', 'month'],
  ] as const)('reports known paid totals for the %s Asia/Ho_Chi_Minh window', async (period, startKey) => {
    const start = windows[startKey];
    const expectedRows = fixtures.filter((fixture) => fixture.paidAt >= start && fixture.paidAt < windows.now);
    const expectedRevenue = expectedRows.reduce((total, fixture) => total + fixture.amount, 0);
    const expectedQuantity = expectedRows.reduce((total, fixture) => total + fixture.quantity, 0);
    const response = await request(app.getHttpServer())
      .get('/admin/dashboard')
      .query({ period })
      .set('x-test-role', 'OWNER')
      .expect(200);

    expect(response.body).toMatchObject({
      period,
      revenue: expectedRevenue,
      orders: expectedRows.length,
      averageOrder: expectedRows.length ? Math.round(expectedRevenue / expectedRows.length) : 0,
    });
    expect(response.body.chart.reduce((total: number, row: { revenue: number }) => total + row.revenue, 0)).toBe(expectedRevenue);
    expect(response.body.popular).toEqual([{ name: 'Dashboard test drink', quantity: expectedQuantity }]);
  });

  it('counts only the current staff shift receipts, including their online transfer confirmations', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/shifts/current-report')
      .set('x-test-role', 'STAFF')
      .expect(200);

    expect(response.body).toMatchObject({
      orders: 3,
      cash: 10000,
      transfer: 40000,
      expectedCash: 60000,
    });
  });

  it('does not expose the store-wide dashboard to staff', async () => {
    await request(app.getHttpServer())
      .get('/admin/dashboard')
      .set('x-test-role', 'STAFF')
      .expect(403);
  });
});
