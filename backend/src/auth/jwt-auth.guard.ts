import { ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { isObservable, lastValueFrom } from 'rxjs';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  async canActivate(context: ExecutionContext) {
    const result = super.canActivate(context);
    const allowed = isObservable(result) ? await lastValueFrom(result) : await result;
    if (!allowed) return allowed;
    const request = context.switchToHttp().getRequest<{ url: string; user?: { mustChangePassword?: boolean; mustChangePin?: boolean } }>();
    const changingCredential = request.url.startsWith('/auth/change-password') || request.url.startsWith('/auth/change-pin') || request.url.startsWith('/auth/me');
    if ((request.user?.mustChangePassword || request.user?.mustChangePin) && !changingCredential) {
      throw new ForbiddenException('Bạn cần đổi mật khẩu trước khi tiếp tục');
    }
    return allowed;
  }
}
