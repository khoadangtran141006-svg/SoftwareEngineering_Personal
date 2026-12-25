import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import type { DataSource } from 'typeorm';
import { MenuImage } from './entities/menu-image.entity.js';
import { UploadController } from './upload.controller.js';

describe('UploadController', () => {
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ownerRequest = { user: { role: 'OWNER' } } as Request & {
    user: { role: string };
  };
  const imageFile = {
    originalname: 'drink.png',
    mimetype: 'image/png',
    size: png.length,
    buffer: png,
  };

  it('stores a validated image in PostgreSQL and returns its API path', async () => {
    const repository = { insert: vi.fn().mockResolvedValue({}) };
    const dataSource = {
      getRepository: vi.fn(() => repository),
    } as unknown as DataSource;
    const controller = new UploadController(dataSource);

    const result = await controller.menuImage(ownerRequest, imageFile);

    expect(result.imageUrl).toMatch(/^\/images\/[0-9a-f-]{36}\.png$/i);
    expect(repository.insert.mock.calls[0]?.[0]).toEqual({
      filename: result.imageUrl.split('/').at(-1),
      contentType: 'image/png',
      imageData: png,
    });
    expect(dataSource.getRepository.mock.calls[0]?.[0]).toBe(MenuImage);
  });

  it('rejects uploads from users other than the owner', async () => {
    const dataSource = { getRepository: vi.fn() } as unknown as DataSource;
    const controller = new UploadController(dataSource);

    await expect(
      controller.menuImage(
        { user: { role: 'STAFF' } } as Request & { user: { role: string } },
        imageFile,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(dataSource.getRepository.mock.calls).toHaveLength(0);
  });

  it('rejects file content that does not match its declared image type', async () => {
    const dataSource = { getRepository: vi.fn() } as unknown as DataSource;
    const controller = new UploadController(dataSource);

    await expect(
      controller.menuImage(ownerRequest, {
        ...imageFile,
        buffer: Buffer.from('not an image'),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(dataSource.getRepository.mock.calls).toHaveLength(0);
  });
});
