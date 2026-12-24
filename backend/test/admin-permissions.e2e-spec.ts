import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AdminController } from '../src/admin/admin.controller.js';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard.js';

describe('Owner and staff permission API', () => {
  let app: INestApplication<App>;
  const query=vi.fn();
  beforeEach(async()=>{
    query.mockReset().mockResolvedValue([]);
    const module=await Test.createTestingModule({controllers:[AdminController],providers:[{provide:DataSource,useValue:{query,transaction:vi.fn()}}]}).overrideGuard(JwtAuthGuard).useValue({canActivate:(context:any)=>{const req=context.switchToHttp().getRequest();req.user={id:7,role:req.headers['x-test-role']??'CUSTOMER'};return true;}}).compile();
    app=module.createNestApplication();await app.init();
  });
  afterEach(async()=>app.close());

  it.each(['CUSTOMER','STAFF'])('%s cannot read OWNER permission management',async role=>{
    await request(app.getHttpServer()).get('/admin/permissions').set('x-test-role',role).expect(403);
    expect(query).not.toHaveBeenCalled();
  });

  it('OWNER can read the permission matrix',async()=>{
    query.mockResolvedValue([{role:'STAFF',permission_key:'STAFF_SALES',enabled:true}]);
    await request(app.getHttpServer()).get('/admin/permissions').set('x-test-role','OWNER').expect(200).expect([{role:'STAFF',permission_key:'STAFF_SALES',enabled:true}]);
  });

  it('rejects a staff operation when OWNER has disabled its API permission',async()=>{
    query.mockResolvedValue([{enabled:false}]);
    await request(app.getHttpServer()).get('/admin/shifts/current-report').set('x-test-role','STAFF').expect(403);
  });
});
