import { ForbiddenException } from '@nestjs/common';
import { StaffController } from './staff.controller.js';

describe('StaffController OWNER authorization',()=>{
  const repo={find:vi.fn(),findOne:vi.fn(),create:vi.fn(),save:vi.fn()};
  const db={query:vi.fn()};
  const controller=new StaffController(repo as never,db as never);
  it.each(['CUSTOMER','STAFF'])('rejects %s when creating a staff account',async role=>{
    await expect(controller.create({user:{id:4,role}} as never,{name:'New staff',email:'new@example.com',password:'temporary123'})).rejects.toBeInstanceOf(ForbiddenException);
    expect(repo.save).not.toHaveBeenCalled();
  });
  it.each(['CUSTOMER','STAFF'])('rejects %s on staff listing',async role=>{
    await expect(controller.list({user:{id:5,role}} as never)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
