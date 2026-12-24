import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import type { Product } from '../../products/entities/product.entity.js';
import type { Order } from './order.entity.js';

@Entity('order_items')
@Index(['orderId'])
export class OrderItem {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne('Order', 'items', {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'orderId' })
  order!: Order;

  @Column({ type: 'integer' })
  orderId!: number;

  @ManyToOne('Product', {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'productId' })
  product!: Product;

  @Column({ type: 'integer' })
  productId!: number;

  @Column({ type: 'varchar', length: 12 })
  size!: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  productNameSnapshot!: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  sizeNameSnapshot!: string | null;

  @Column({ type: 'integer', nullable: true })
  unitPriceSnapshot!: number | null;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  toppingSnapshots!: Array<{ name: string; price: number }>;

  @Column({ type: 'integer' })
  quantity!: number;

  @Column({ type: 'integer' })
  lineTotal!: number;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  toppings!: string[];

  @Column({ type: 'varchar', length: 200, default: '' })
  note!: string;
}
