import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity.js';
import { MenuImage } from './entities/menu-image.entity.js';
import { AdminController } from './admin.controller.js';
import { ImagesController } from './images.controller.js';
import { UploadController } from './upload.controller.js';
@Module({ imports: [TypeOrmModule.forFeature([User, MenuImage])], controllers: [AdminController, ImagesController, UploadController] })
export class AdminModule {}
