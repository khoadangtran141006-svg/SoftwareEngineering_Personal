import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity.js';
import { AdminController } from './admin.controller.js';
import { UploadController } from './upload.controller.js';
@Module({ imports: [TypeOrmModule.forFeature([User])], controllers: [AdminController, UploadController] })
export class AdminModule {}
