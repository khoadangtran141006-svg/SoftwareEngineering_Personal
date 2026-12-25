import { NotFoundException } from '@nestjs/common';
import type { Response } from 'express';
import type { DataSource } from 'typeorm';
import { MenuImage } from './entities/menu-image.entity.js';
import { ImagesController } from './images.controller.js';

describe('ImagesController', () => {
  const filename = '123e4567-e89b-12d3-a456-426614174000.png';
  const imageData = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  it('returns stored image bytes with safe cache and content headers', async () => {
    const repository = {
      findOneBy: vi
        .fn()
        .mockResolvedValue({ filename, contentType: 'image/png', imageData }),
    };
    const dataSource = {
      getRepository: vi.fn(() => repository),
    } as unknown as DataSource;
    const response = {
      setHeader: vi.fn(),
      send: vi.fn(),
    } as unknown as Response;
    const controller = new ImagesController(dataSource);

    await controller.findOne(filename, response);
    expect(repository.findOneBy.mock.calls[0]?.[0]).toEqual({ filename });
    expect(dataSource.getRepository.mock.calls[0]?.[0]).toBe(MenuImage);
    expect(response.setHeader.mock.calls).toContainEqual([
      'Content-Type',
      'image/png',
    ]);
    expect(response.setHeader.mock.calls).toContainEqual([
      'X-Content-Type-Options',
      'nosniff',
    ]);
    expect(response.send.mock.calls[0]?.[0]).toBe(imageData);
  });

  it('rejects path-like image names without querying the database', async () => {
    const dataSource = { getRepository: vi.fn() } as unknown as DataSource;
    const controller = new ImagesController(dataSource);

    await expect(
      controller.findOne('../secret.png', {} as Response),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(dataSource.getRepository.mock.calls).toHaveLength(0);
  });
});
