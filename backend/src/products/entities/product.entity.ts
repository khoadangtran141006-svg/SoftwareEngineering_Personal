import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 50 })
  category: string;

  @Column({ type: 'integer' })
  price: number;

  @Column({ type: 'text' })
  imageUrl: string;

  @Column({ type: 'integer', default: 0 })
  stock: number;

  @Column({ type: 'integer', default: 0 })
  version: number;

  @Column({ type:'integer', nullable:true })
  categoryId: number | null;

  @Column({ type:'boolean', default:true })
  isActive: boolean;

  @Column({ type:'text', default:'' })
  description: string;

  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
