import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { GLOBAL_IP_THROTTLE, THROTTLE_ERROR_MESSAGE } from '../throttling.js';

interface Window {
  count: number;
  resetAt: number;
}

const MAX_TRACKED_IPS = 50_000;

// Lớp chặn theo IP chạy TRƯỚC auth guard: bảo vệ các route bảo vệ khỏi flood ẩn danh
// (thứ mà ThrottlerGuard không thấy vì nó chạy sau auth). Cửa sổ cố định, trong bộ nhớ.
@Injectable()
export class IpThrottleGuard implements CanActivate {
  private readonly windows = new Map<string, Window>();

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ ip?: string }>();
    const key = request.ip ?? 'unknown';
    const now = Date.now();

    const current = this.windows.get(key);
    if (!current || current.resetAt <= now) {
      this.windows.set(key, {
        count: 1,
        resetAt: now + GLOBAL_IP_THROTTLE.ttl,
      });
      return true;
    }

    current.count += 1;
    if (current.count > GLOBAL_IP_THROTTLE.limit) {
      throw new HttpException(
        THROTTLE_ERROR_MESSAGE,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Dọn cửa sổ hết hạn khi số IP theo dõi phình to.
    if (this.windows.size > MAX_TRACKED_IPS) {
      for (const [ip, window] of this.windows) {
        if (window.resetAt <= now) this.windows.delete(ip);
      }
    }

    return true;
  }
}
