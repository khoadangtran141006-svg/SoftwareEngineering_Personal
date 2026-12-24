import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module.js';
import { applySecurity, corsOrigins } from './security/security.js';
import { join } from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const uploadDir = process.env.UPLOAD_DIR ?? join(process.cwd(), 'uploads');
  if (!existsSync(uploadDir)) mkdirSync(uploadDir, { recursive: true });
  app.use('/uploads', (await import('express')).default.static(uploadDir, { fallthrough: false, maxAge: '7d' }));

  applySecurity(app);

  app.enableCors({
    origin: corsOrigins(),
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port);

  console.log(`Backend running: http://localhost:${port}`);
}

bootstrap().catch((error) => {
  console.error('Failed to start application:', error);
  process.exitCode = 1;
});
