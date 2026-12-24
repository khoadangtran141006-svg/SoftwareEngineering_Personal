import { ForbiddenException } from '@nestjs/common';
import { StaffController } from './staff.controller.js';

describe('StaffController OWNER authorization',()=>{
  const repo={find:vi.fn(),findOne:vi.fn(),create:vi.fn(),save:vi.fn()};
  const db={query:vi.fn()};
  const controller=new StaffController(repo as never,db as never);
  beforeEach(() => { vi.clearAllMocks(); });
  it.each(['CUSTOMER','STAFF'])('rejects %s when creating a staff account',async role=>{
    await expect(controller.create({user:{id:4,role}} as never,{name:'New staff',staffCode:'NV001',pin:'123456'})).rejects.toBeInstanceOf(ForbiddenException);
    expect(repo.save).not.toHaveBeenCalled();
  });
  it.each(['CUSTOMER','STAFF'])('rejects %s on staff listing',async role=>{
    await expect(controller.list({user:{id:5,role}} as never)).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('stores an owner-issued PIN as a hash and requires a change at first login', async () => {
    const bcrypt = await import('bcrypt');
    repo.findOne.mockResolvedValue(null);
    repo.create.mockImplementation((value) => value);
    repo.save.mockImplementation(async (value) => ({ ...value, id: 9 }));
    const result = await controller.create({ user: { id: 1, role: 'OWNER' } } as never, { name: 'Lan', staffCode: 'nv002', pin: '123456' });
    expect(repo.save).toHaveBeenCalledOnce();
    const saved = repo.save.mock.calls[0][0] as { pinHash: string; mustChangePin: boolean; staffCode: string; email: string | null };
    expect(saved.pinHash).not.toBe('123456');
    await expect(bcrypt.compare('123456', saved.pinHash)).resolves.toBe(true);
    expect(saved).toMatchObject({ mustChangePin: true, staffCode: 'NV002', email: null });
    expect(result).not.toHaveProperty('pinHash');
  });
});
