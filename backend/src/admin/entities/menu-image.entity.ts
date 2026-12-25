import { Check, Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

@Entity('menu_images')
@Check('menu_images_content_type_check', `"content_type" IN ('image/jpeg', 'image/png', 'image/webp')`)
@Check('menu_images_image_data_check', 'octet_length("image_data") <= 5242880')
export class MenuImage {
  @PrimaryColumn({ type: 'varchar', length: 41 })
  filename!: string;

  @Column({ name: 'content_type', type: 'varchar', length: 20 })
  contentType!: string;

  @Column({ name: 'image_data', type: 'bytea' })
  imageData!: Buffer;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
