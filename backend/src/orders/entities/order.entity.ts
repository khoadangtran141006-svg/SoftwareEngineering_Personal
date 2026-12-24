import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';

import type { OrderItem } from './order-item.entity.js';
import type { User } from '../../users/entities/user.entity.js';

@Index('IDX_orders_staffId_createdAt', ['staffId', 'createdAt'])

@Entity('orders')
// Lịch sử đơn của khách (GET /orders/me) và dọn đơn quá hạn lọc theo các cột này.
@Index(['userId', 'createdAt'])
@Index(['status', 'createdAt'])
export class Order {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', unique: true, length: 30 })
  orderCode!: string;

  @Column({ name: 'payment_reference', type: 'varchar', unique: true, length: 32, nullable: true })
  paymentReference!: string | null;

  @Column({
    type: 'varchar',
    length: 30,
    default: 'PENDING',
  })
  status!: string;

  @Column({ type: 'integer' })
  total!: number;

  @Column({ type: 'varchar', length: 30, nullable: true })
  paymentMethod!: string | null;

  @Column({ type: 'varchar', length: 20, default: 'ONLINE' })
  salesChannel!: 'ONLINE' | 'IN_STORE' | 'GRABFOOD' | 'SHOPEEFOOD';

  @Column({ type: 'integer', nullable: true })
  staffId!: number | null;

  @Column({ type: 'integer', nullable: true })
  userId!: number | null;

  @ManyToOne('User', 'orders', {
    nullable: true,
    onDelete: 'SET NULL',
  })
  user!: User | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @OneToMany('OrderItem', 'order', {
    cascade: true,
  })
  items!: OrderItem[];
}
