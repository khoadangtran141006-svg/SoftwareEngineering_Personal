import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import { DataSource } from 'typeorm';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { MenuImage } from './entities/menu-image.entity.js';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
type Upload = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

@Controller('admin/uploads')
@UseGuards(JwtAuthGuard)
export class UploadController {
  constructor(private readonly dataSource: DataSource) {}

  @Post('menu-image')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_SIZE } }),
  )
  async menuImage(
    @Req() req: Request & { user: { role: string } },
    @UploadedFile() file?: Upload,
  ) {
    if (req.user.role !== 'OWNER')
      throw new ForbiddenException('Chỉ OWNER được tải ảnh menu lên');
    if (!file) throw new BadRequestException('Chọn một ảnh để tải lên');

    const signatures: Record<
      string,
      { ext: string; valid: (buffer: Buffer) => boolean }
    > = {
      'image/jpeg': {
        ext: '.jpg',
        valid: (buffer) =>
          buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
      },
      'image/png': {
        ext: '.png',
        valid: (buffer) =>
          buffer
            .subarray(0, 8)
            .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
      },
      'image/webp': {
        ext: '.webp',
        valid: (buffer) =>
          buffer.toString('ascii', 0, 4) === 'RIFF' &&
          buffer.toString('ascii', 8, 12) === 'WEBP',
      },
    };
    const type = signatures[file.mimetype];
    if (!type || !type.valid(file.buffer)) {
      throw new BadRequestException('Chỉ nhận ảnh JPG, PNG hoặc WebP hợp lệ');
    }

    const filename = `${randomUUID()}${type.ext}`;
    await this.dataSource.getRepository(MenuImage).insert({
      filename,
      contentType: file.mimetype,
      imageData: file.buffer,
    });

    return { imageUrl: `/images/${filename}` };
  }
}
