import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity.js';

/**
 * Khởi tạo OWNER đầu tiên. Không bao giờ nâng quyền hay ghi đè tài khoản đã tồn tại.
 */
@Injectable()
export class StaffSeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(StaffSeedService.name);

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap() {
    const email = this.config.get<string>('OWNER_EMAIL')?.trim().toLowerCase();
    const password = this.config.get<string>('OWNER_PASSWORD');
    if (!email || !password) return;

    const existing = await this.users.findOne({ where: { email } });
    if (existing) {
      return;
    }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{12,128}$/.test(password)) {
      throw new Error('OWNER_PASSWORD must contain 12+ characters, upper/lowercase letters, a number, and a symbol.');
    }
    await this.users.save(
      this.users.create({
        name: this.config.get<string>('OWNER_NAME') ?? 'Chủ quán',
        email,
        passwordHash: await bcrypt.hash(password, 10),
        role: 'OWNER',
        mustChangePassword: false,
      }),
    );
    this.logger.log(`Đã khởi tạo tài khoản OWNER: ${email}`);
  }
}
