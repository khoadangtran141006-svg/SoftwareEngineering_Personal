import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';

import { Order } from './entities/order.entity.js';
import { User } from '../users/entities/user.entity.js';
import { Payment } from '../payments/entities/payment.entity.js';
import { OrderItem } from './entities/order-item.entity.js';
import { Product } from '../products/entities/product.entity.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { PromotionsService } from '../promotions/promotions.service.js';
import { OrderStateService } from './order-state.service.js';
import { OrderStatus } from './order-status.enum.js';

/** Đơn barista cần xử lý: đã thanh toán và chưa giao khách. */
const ACTIVE_FOR_STAFF = [OrderStatus.PAID, OrderStatus.PREPARING, OrderStatus.READY];

/** Các trạng thái chưa thanh toán thành công: khách được hủy và hệ thống được tự hết hạn. */
const CANCELLABLE_BY_CUSTOMER = [OrderStatus.PENDING, OrderStatus.PAYMENT_FAILED];

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,

    @InjectRepository(OrderItem)
    private readonly orderItemRepository: Repository<OrderItem>,

    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,

    private readonly dataSource: DataSource,
    private readonly inventory: InventoryService,
    private readonly promotions: PromotionsService,
    private readonly orderState: OrderStateService,
  ) {}

  async createOrder(createOrderDto: CreateOrderDto, userId: number | null, source: { salesChannel: 'IN_STORE' | 'GRABFOOD' | 'SHOPEEFOOD' | 'ONLINE'; staffId: number | null } = { salesChannel: userId === null ? 'IN_STORE' : 'ONLINE', staffId: null }) {
    if (source.salesChannel === 'GRABFOOD' || source.salesChannel === 'SHOPEEFOOD') throw new BadRequestException('Kênh bán này hiện không được hỗ trợ.');
    if (source.salesChannel === 'ONLINE' || source.salesChannel === 'IN_STORE') {
      const missing = ['BANK_ACCOUNT', 'BANK_ACCOUNT_NAME'].filter((key) => !process.env[key]?.trim());
      if (missing.length) throw new BadRequestException(`Chưa cấu hình ${missing.join(' và ')}; chưa tạo đơn hàng.`);
      if ((process.env.BANK_ID ?? 'MB').toUpperCase() !== 'MB') throw new BadRequestException('BANK_ID phải là MB để tạo đơn VietQR.');
    }
    return this.dataSource.transaction(async (manager) => {
      // Chống giữ kho: mỗi khách chỉ có tối đa vài đơn chưa thanh toán. Khóa dòng user để không lách bằng gửi đồng thời.
      if (userId !== null) await manager.findOne(User, { where: { id: userId }, lock: { mode: 'pessimistic_write' } });
      const unpaid = userId === null ? 0 : await manager.count(Order, { where: { userId, status: In(CANCELLABLE_BY_CUSTOMER) } });
      if (unpaid >= Number(process.env.MAX_UNPAID_ORDERS ?? 3)) {
        throw new BadRequestException('Bạn đang có quá nhiều đơn chưa thanh toán. Hãy thanh toán hoặc hủy bớt.');
      }

      let total = 0;

      const orderItems: Partial<OrderItem>[] = [];

      for (const item of createOrderDto.items) {
        const product = await manager.findOne(Product, {
          where: { id: item.productId, deletedAt: IsNull() },
        });

        if (!product) {
          throw new NotFoundException(
            `Không tìm thấy sản phẩm có id ${item.productId}`,
          );
        }
        if (!product.isActive) throw new BadRequestException(`Sản phẩm "${product.name}" hiện không bán`);

        const sizeRow = (await manager.query('SELECT code,name,price FROM product_sizes WHERE "productId"=$1 AND code=$2 AND is_active=true',[product.id,item.size]))[0];
        if (!sizeRow) throw new BadRequestException('Size không còn khả dụng');
        const toppings = item.toppings ?? [];
        const toppingRows = toppings.length ? await manager.query('SELECT t.id,t.name,t.price FROM toppings t JOIN product_toppings pt ON pt."toppingId"=t.id WHERE pt."productId"=$1 AND t.name=ANY($2) AND t.is_active=true',[product.id,toppings]) : [];
        if(toppingRows.length !== new Set(toppings).size) throw new BadRequestException('Topping không áp dụng cho món này');
        const unitPrice = Number(sizeRow.price) + toppingRows.reduce((sum: number,t: {price:number})=>sum+Number(t.price),0);

        const lineTotal = unitPrice * item.quantity;

        total += lineTotal;

        orderItems.push({
          productId: product.id,
          size: item.size,
          productNameSnapshot: product.name,
          sizeNameSnapshot: sizeRow.name,
          unitPriceSnapshot: unitPrice,
          quantity: item.quantity,
          lineTotal,
          toppings,
          toppingSnapshots: toppingRows.map((t: {name:string;price:number})=>({name:t.name,price:Number(t.price)})),
          note: item.note?.trim() ?? '',
        });
      }

      const discount = await this.promotions.discount(createOrderDto.promotionCode, total);
      total -= discount;
      const orderCode = this.generateOrderCode();

      const order = manager.create(Order, {
        orderCode,
        status: 'PENDING',
        total,
        userId,
        salesChannel: source.salesChannel,
        staffId: source.staffId,
      });

      const savedOrder = await manager.save(Order, order);
      savedOrder.paymentReference = `BI${savedOrder.id}`;
      await manager.save(Order, savedOrder);

      for (const item of orderItems) await this.inventory.reserveRecipe(manager, Number(item.productId), String(item.size), (item.toppings ?? []) as string[], Number(item.quantity), savedOrder.id);

      const itemsToSave = orderItems.map((item) =>
        manager.create(OrderItem, {
          ...item,
          orderId: savedOrder.id,
        }),
      );

      await manager.save(OrderItem, itemsToSave);

      await manager.query(`INSERT INTO sheet_sync_outbox(event_type,payload) VALUES('ORDER_CREATED',$1::jsonb)`, [JSON.stringify({ orderId: savedOrder.id, orderCode: savedOrder.orderCode, createdAt: savedOrder.createdAt, salesChannel: savedOrder.salesChannel, total: savedOrder.total, items: itemsToSave.map((item) => ({ name: item.productNameSnapshot, size: item.sizeNameSnapshot, quantity: item.quantity, lineTotal: item.lineTotal })) })]);

      return {
        id: savedOrder.id,
        orderCode: savedOrder.orderCode,
        paymentReference: savedOrder.paymentReference,
        status: savedOrder.status,
        total: savedOrder.total,
        discount,
      };
    });
  }

  async findMine(userId: number) {
    return this.orderRepository.find({
      where: { userId },
      relations: { items: { product: true } },
      order: { createdAt: 'DESC' },
    });
  }

  /** Danh sách đơn đang cần pha chế cho barista, đơn cũ nhất trước; không trả thông tin nhạy cảm của khách. */
  async findActiveForStaff() {
    const orders = await this.orderRepository.find({
      where: { status: In(ACTIVE_FOR_STAFF) },
      relations: { items: { product: true }, user: true },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
    return orders.map(({ user, ...order }) => ({ ...order, customerName: user?.name ?? null }));
  }

  /** Đơn đang chờ thu tiền tại quầy. */
  async findUnpaidForStaff() {
    const orders = await this.orderRepository.find({
      where: { status: In(CANCELLABLE_BY_CUSTOMER) },
      relations: { items: { product: true }, user: true },
      order: { createdAt: 'ASC' },
    });
    return orders.map(({ user, ...order }) => ({ ...order, customerName: user?.name ?? null }));
  }

  /** Nhân viên xác nhận ĐÃ NHẬN tiền (tiền mặt hoặc chuyển khoản). Khóa dòng đơn nên không thu hai lần. */
  async confirmPayment(id: number, method: 'Tiền mặt' | 'Chuyển khoản', actorId?:number) {
    return this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
      if (method === 'Tiền mặt' && !['GRABFOOD', 'SHOPEEFOOD'].includes(order.salesChannel)) throw new BadRequestException('Đơn mới chỉ nhận chuyển khoản VietQR.');
      if (!CANCELLABLE_BY_CUSTOMER.includes(order.status as OrderStatus)) {
        throw new BadRequestException('Đơn hàng không ở trạng thái chờ thanh toán');
      }
      order.status = OrderStatus.PAID;
      order.paymentMethod = method;
      await manager.save(order);
      if (order.userId) {
        await manager.increment(User, { id: order.userId }, 'loyaltyPoints', this.promotions.loyaltyPoints(order.total));
      }
      await manager.save(Payment, manager.create(Payment, {
        idempotencyKey: `counter-${order.id}`,
        orderId: order.id,
        method,
        status: 'SUCCEEDED',
        amount: order.total,
      }));
      await manager.query(`INSERT INTO cash_entries(direction,category,amount,description,"paymentMethod","actorId",order_id) VALUES('IN','ORDER',$1,$2,$3,$4,$5)`,[order.total,`Thu đơn ${order.orderCode}`,method,actorId??null,order.id]);
      if (actorId) await manager.query('INSERT INTO audit_logs("actorId",action,entity,"entityId",details) VALUES($1,$2,$3,$4,$5)',[actorId,'MANUAL_PAYMENT_CONFIRMATION','ORDER',String(order.id),JSON.stringify({method,total:order.total})]);
      await manager.query(`INSERT INTO sheet_sync_outbox(event_type,payload) VALUES('ORDER_PAID',$1::jsonb)`,[JSON.stringify({ orderId:order.id, orderCode:order.orderCode, paidAt:new Date().toISOString(), channel:order.salesChannel, paymentMethod:method, total:order.total })]);
      return order;
    });
  }
  /** Nhân viên cập nhật trạng thái đơn (theo state machine). */
  async updateStatus(id: number, next: OrderStatus, actorId?:number) {
    return this.changeStatus(id, next, {actorId});
  }

  /**
   * Khách tự hủy đơn của mình. Chỉ hủy được khi đơn chưa thanh toán (PENDING / PAYMENT_FAILED);
   * đơn đã PAID cần hoàn tiền nên phải do nhân viên xử lý.
   */
  async cancelMine(id: number, userId: number) {
    return this.changeStatus(id, OrderStatus.CANCELLED, {
      ownerId: userId,
      allowedFrom: CANCELLABLE_BY_CUSTOMER,
    });
  }

  async cancelPendingByStaff(id: number, actorId: number) {
    return this.changeStatus(id, OrderStatus.CANCELLED, { allowedFrom: CANCELLABLE_BY_CUSTOMER, actorId });
  }

  /**
   * Hủy các đơn chưa thanh toán đã tạo quá lâu để trả lại tồn kho đã giữ chỗ.
   * Trả về số đơn đã được hủy.
   */
  async expireStaleOrders(maxAgeMs: number): Promise<number> {
    // So sánh bằng đồng hồ của CƠ SỞ DỮ LIỆU (cùng nguồn với cột createdAt), không dùng đồng hồ của máy chạy
    // backend: hai đồng hồ này có thể lệch nhau (ví dụ Docker Desktop trên Windows) và làm hủy nhầm đơn mới.
    const stale: Array<{ id: number }> = await this.orderRepository
      .createQueryBuilder('o')
      .select('o.id', 'id')
      .where('o.status IN (:...statuses)', { statuses: CANCELLABLE_BY_CUSTOMER })
      .andWhere(`o."createdAt" < CURRENT_TIMESTAMP - make_interval(secs => (:seconds)::double precision)`, {
        seconds: maxAgeMs / 1000,
      })
      .orderBy('o.id', 'ASC')
      .limit(100)
      .getRawMany();

    let expired = 0;
    for (const { id } of stale) {
      try {
        // allowedFrom được kiểm tra lại dưới khóa dòng: đơn vừa được thanh toán thì bị bỏ qua.
        await this.changeStatus(id, OrderStatus.CANCELLED, { allowedFrom: CANCELLABLE_BY_CUSTOMER });
        expired += 1;
      } catch (error) {
        if (!(error instanceof BadRequestException) && !(error instanceof NotFoundException)) throw error;
      }
    }
    return expired;
  }

  private async changeStatus(
    id: number,
    next: OrderStatus,
    options: { ownerId?: number; allowedFrom?: OrderStatus[]; actorId?:number } = {},
  ) {
    return this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
      if (options.ownerId !== undefined && order.userId !== options.ownerId) {
        throw new ForbiddenException('Bạn không có quyền thao tác trên đơn hàng này');
      }
      if (options.allowedFrom && !options.allowedFrom.includes(order.status as OrderStatus)) {
        throw new BadRequestException('Đơn hàng không thể hủy ở trạng thái hiện tại');
      }

      this.orderState.assertTransition(order.status as OrderStatus, next);

      if (next === OrderStatus.CANCELLED) {
        // Đơn bị hủy thì trả lại số lượng đã giữ chỗ lúc tạo đơn.
        await this.inventory.releaseOrder(manager, order.id);
      }

      // Hủy đơn đã thanh toán: thu hồi điểm thưởng đã cộng (tiền hoàn do nhân viên trả lại khách).
      if (next === OrderStatus.CANCELLED && order.status === OrderStatus.PAID && order.userId) {
        await manager.decrement(User, { id: order.userId }, 'loyaltyPoints', this.promotions.loyaltyPoints(order.total));
      }

      const previousStatus=order.status;
      if(next===OrderStatus.CANCELLED&&previousStatus===OrderStatus.PAID) await manager.query(`INSERT INTO cash_entries(direction,category,amount,description,"paymentMethod","actorId",order_id) VALUES('OUT','REFUND',$1,$2,$3,$4,$5)`,[order.total,`Hoàn đơn ${order.orderCode}`,order.paymentMethod,options.actorId??null,order.id]);
      order.status = next;
      const saved=await manager.save(order);
      await manager.query(`INSERT INTO sheet_sync_outbox(event_type,payload) VALUES('ORDER_STATUS',$1::jsonb)`,[JSON.stringify({orderId:order.id,orderCode:order.orderCode,updatedAt:new Date().toISOString(),status:next,total:order.total,paymentMethod:order.paymentMethod,salesChannel:order.salesChannel})]);
      if(options.actorId) await manager.query('INSERT INTO audit_logs("actorId",action,entity,"entityId",details) VALUES($1,$2,$3,$4,$5)',[options.actorId,next==='CANCELLED'?'CANCEL_ORDER':'UPDATE_ORDER_STATUS','ORDER',String(order.id),JSON.stringify({from:previousStatus,to:next})]);
      return saved;
    });
  }

  private generateOrderCode(): string {
    const now = new Date();

    const date = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('');

    const random = Math.floor(100000 + Math.random() * 900000);

    return `BI-${date}-${random}`;
  }
}
