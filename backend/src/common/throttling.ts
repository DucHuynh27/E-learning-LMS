import type {
  ThrottlerGetTrackerFunction,
  ThrottlerModuleOptions,
  ThrottlerStorage,
} from '@nestjs/throttler';
import { RedisThrottlerStorage } from './throttler-redis.storage.js';

// Ngưỡng mặc định cho toàn API: rộng rãi để không chặn nhầm luồng học bình thường.
export const GLOBAL_THROTTLE = { ttl: 60_000, limit: 100 } as const;

// Lớp chặn theo IP chạy TRƯỚC auth (không biết người dùng): rộng, chỉ để chặn flood ẩn danh.
export const GLOBAL_IP_THROTTLE = { ttl: 60_000, limit: 300 } as const;

// Quản lý quiz (tạo/thay) — thao tác của giảng viên, không cần tần suất cao.
export const QUIZ_MANAGE_THROTTLE = { ttl: 60_000, limit: 30 } as const;

// Login siết chặt hơn hẳn để chặn dò mật khẩu (brute force).
export const LOGIN_THROTTLE = { ttl: 60_000, limit: 5 } as const;

// Register tạo tài khoản: đủ rộng cho người dùng thật, đủ chặt để chặn spam/đoán email.
export const REGISTER_THROTTLE = { ttl: 60_000, limit: 10 } as const;

// Refresh access token xảy ra định kỳ nên rộng hơn login.
export const REFRESH_THROTTLE = { ttl: 60_000, limit: 20 } as const;

// Bắt attempt rẻ và có thể lặp; submit là điểm nhạy cảm nên siết chặt hơn.
export const QUIZ_START_THROTTLE = { ttl: 60_000, limit: 10 } as const;
export const QUIZ_SUBMIT_THROTTLE = { ttl: 60_000, limit: 5 } as const;

// Đọc quiz là thao tác nhẹ và có thể lặp khi dashboard tải lại: ngưỡng rộng.
export const QUIZ_READ_THROTTLE = { ttl: 60_000, limit: 30 } as const;

// Lớp throttle thô theo IP chạy TRƯỚC auth (issue #31): chặn spam ẩn danh (dội 401
// vào route bảo vệ) mà throttler theo tài khoản (chạy sau auth) không phủ tới. Ngưỡng
// rộng để không ảnh hưởng luồng học bình thường của một IP/NAT.
export const ANONYMOUS_IP_THROTTLE = { ttl: 60_000, limit: 300 } as const;

export type AnonymousIpThrottleOptions = {
  ttl: number;
  limit: number;
};

export const THROTTLE_ERROR_MESSAGE = 'Too many requests';

type RequestWithUser = {
  user?: { userId?: string };
  ip?: string;
};

// Tracker mặc định: đếm theo tài khoản khi request đã xác thực, ngược lại theo IP.
// ThrottlerGuard chạy sau guard xác thực nên `req.user` đã sẵn có — nhờ vậy nhiều
// học viên chung một IP (NAT, proxy) vẫn có bucket riêng.
export const accountOrIpTracker: ThrottlerGetTrackerFunction = (req) => {
  const userId = (req as RequestWithUser).user?.userId;
  return userId ? `user:${userId}` : `ip:${String((req as RequestWithUser).ip)}`;
};

// Login là route công khai (chưa có user). Đếm theo **email + IP** để:
// - vẫn chặn dò mật khẩu vào một account từ cùng một IP,
// - nhưng KHÔNG cho một IP khoá đăng nhập của chủ tài khoản từ IP khác (chống lockout DoS).
// Spam phân tán nhiều IP vẫn bị chặn bởi ngưỡng toàn cục theo IP.
export const loginTracker: ThrottlerGetTrackerFunction = (req) => {
  const email =
    typeof req.body?.email === 'string'
      ? req.body.email.trim().toLowerCase()
      : '';
  const ip = String((req as RequestWithUser).ip);
  return email ? `login:${email}:${ip}` : `login:ip:${ip}`;
};

// Chỉ cần `get` để đọc cấu hình; ConfigService thỏa interface này.
export interface ThrottlerConfigReader {
  get<T = unknown>(key: string): T | undefined;
}

// Mặc định in-memory cho dev (một instance). Bật `THROTTLE_STORAGE=redis` khi chạy
// nhiều instance để mọi instance dùng chung bộ đếm.
export function createThrottlerStorage(
  config?: ThrottlerConfigReader,
): ThrottlerStorage | undefined {
  if (config?.get<string>('THROTTLE_STORAGE') !== 'redis') return undefined;
  const url = config.get<string>('THROTTLE_REDIS_URL');
  if (!url) {
    throw new Error(
      'THROTTLE_STORAGE=redis yêu cầu THROTTLE_REDIS_URL (vd redis://:password@localhost:6379)',
    );
  }
  return new RedisThrottlerStorage({ url });
}

// Dùng chung cho runtime và test để test kiểm chứng đúng cấu hình thật.
export function throttlerRootOptions(
  config?: ThrottlerConfigReader,
): ThrottlerModuleOptions {
  const storage = createThrottlerStorage(config);
  return {
    errorMessage: THROTTLE_ERROR_MESSAGE,
    getTracker: accountOrIpTracker,
    throttlers: [{ ...GLOBAL_THROTTLE }],
    ...(storage ? { storage } : {}),
  };
}
