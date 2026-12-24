import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UnauthorizedException } from '@nestjs/common';
import { User } from '../users/entities/user.entity.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService, @InjectRepository(User) private readonly users: Repository<User>) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: { sub: number }) {
    const user = await this.users.findOne({ where: { id: payload.sub } });
    if (!user || !user.isActive || (user.pinLockedUntil && user.pinLockedUntil.getTime() > Date.now())) throw new UnauthorizedException('Tài khoản đã bị khóa hoặc không tồn tại');
    return { id: user.id, email: user.email, role: user.role, mustChangePassword: user.mustChangePassword, mustChangePin: user.mustChangePin };
  }
}
