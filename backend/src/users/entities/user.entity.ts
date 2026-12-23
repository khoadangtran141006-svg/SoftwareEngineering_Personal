import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';

import type { Order } from '../../orders/entities/order.entity.js';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @Column({ type: 'varchar', unique: true, length: 150 })
  email!: string;

  @Column({ type: 'varchar', length: 255 })
  passwordHash!: string;

  @Column({ type: 'integer', default: 0 })
  loyaltyPoints!: number;

  @Column({ type: 'varchar', length: 20, default: 'CUSTOMER' })
  role!: 'CUSTOMER' | 'STAFF' | 'OWNER';

  @Column({ type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ type: 'boolean', default: false })
  mustChangePassword!: boolean;

  @Column({ type: 'timestamp', default: () => 'now()' })
  updatedAt!: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @OneToMany('Order', 'user')
  orders!: Order[];
}
