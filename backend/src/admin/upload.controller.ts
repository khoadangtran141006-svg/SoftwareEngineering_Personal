import { BadRequestException, Controller, Post, Req, UploadedFile, UseGuards, UseInterceptors, ForbiddenException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

type Upload = { originalname:string; mimetype:string; size:number; buffer:Buffer };
@Controller('admin/uploads') @UseGuards(JwtAuthGuard)
export class UploadController {
  @Post('menu-image') @UseInterceptors(FileInterceptor('file',{limits:{fileSize:5*1024*1024}}))
  async menuImage(@Req() req:Request & {user:{role:string}},@UploadedFile() file?:Upload) {
    if(req.user.role!=='OWNER') throw new ForbiddenException('Chỉ OWNER được tải ảnh menu lên');
    if(!file) throw new BadRequestException('Chọn một ảnh để tải lên');
    const signatures:Record<string,{ext:string;valid:(b:Buffer)=>boolean}>={
      'image/jpeg':{ext:'.jpg',valid:b=>b[0]===0xff&&b[1]===0xd8&&b[2]===0xff},
      'image/png':{ext:'.png',valid:b=>b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))},
      'image/webp':{ext:'.webp',valid:b=>b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'},
    };
    const type=signatures[file.mimetype]; if(!type||!type.valid(file.buffer)) throw new BadRequestException('Chỉ nhận ảnh JPG, PNG hoặc WebP hợp lệ');
    const dir=process.env.UPLOAD_DIR??join(process.cwd(),'uploads'); await mkdir(dir,{recursive:true}); const filename=`${randomUUID()}${type.ext}`;
    await writeFile(join(dir,filename),file.buffer,{flag:'wx'}); return {imageUrl:`/uploads/${filename}`};
  }
}
