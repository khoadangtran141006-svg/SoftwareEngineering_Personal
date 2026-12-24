import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';

import type { Order } from '../../orders/entities/order.entity.js';

@Entity('users')
@Index('IDX_users_staffCode', ['staffCode'], { unique: true, where: '"staffCode" IS NOT NULL' })
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @Column({ type: 'varchar', unique: true, length: 150, nullable: true })
  email!: string | null;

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

  @Column({ type: 'varchar', length: 24, nullable: true })
  staffCode!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  pinHash!: string | null;

  @Column({ type: 'integer', default: 0 })
  failedPinAttempts!: number;

  @Column({ type: 'timestamp', nullable: true })
  pinLockedUntil!: Date | null;

  @Column({ type: 'boolean', default: false })
  mustChangePin!: boolean;

  @Column({ type: 'timestamp', default: () => 'now()' })
  updatedAt!: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @OneToMany('Order', 'user')
  orders!: Order[];
}
