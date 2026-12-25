import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { DataSource } from 'typeorm';
import { MenuImage } from './entities/menu-image.entity.js';

const IMAGE_FILENAME =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

@Controller('images')
export class ImagesController {
  constructor(private readonly dataSource: DataSource) {}

  @Get(':filename')
  async findOne(
    @Param('filename') filename: string,
    @Res() response: Response,
  ): Promise<void> {
    if (!IMAGE_FILENAME.test(filename))
      throw new NotFoundException('Không tìm thấy ảnh');

    const image = await this.dataSource
      .getRepository(MenuImage)
      .findOneBy({ filename });
    if (!image) throw new NotFoundException('Không tìm thấy ảnh');

    response.setHeader('Content-Type', image.contentType);
    response.setHeader('Content-Length', image.imageData.length);
    response.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    response.send(image.imageData);
  }
}
