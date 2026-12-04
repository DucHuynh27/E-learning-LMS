import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

// Cho route công khai: nếu có Bearer token thì gán request.user, còn không có/hỏng
// thì vẫn cho qua (không ném 401). Dùng để route public biết người xem là ai.
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{
      headers?: Record<string, string | undefined>;
    }>();
    if (!request.headers?.authorization) return true;
    return super.canActivate(context);
  }

  handleRequest<TUser = unknown>(_err: unknown, user: TUser): TUser | undefined {
    return user ?? undefined;
  }
}
