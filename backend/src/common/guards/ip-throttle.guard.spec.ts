import { ExecutionContext, HttpException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { GLOBAL_IP_THROTTLE } from '../throttling.js';
import { IpThrottleGuard } from './ip-throttle.guard.js';

function contextFor(ip: string): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ ip }) }),
  } as unknown as ExecutionContext;
}

describe('IpThrottleGuard', () => {
  it('chặn bằng 429 sau khi vượt ngưỡng theo IP', () => {
    const guard = new IpThrottleGuard();
    const context = contextFor('1.2.3.4');

    for (let i = 0; i < GLOBAL_IP_THROTTLE.limit; i++) {
      expect(guard.canActivate(context)).toBe(true);
    }
    expect(() => guard.canActivate(context)).toThrow(HttpException);
  });

  it('đếm riêng theo từng IP', () => {
    const guard = new IpThrottleGuard();
    for (let i = 0; i < GLOBAL_IP_THROTTLE.limit; i++) {
      guard.canActivate(contextFor('1.1.1.1'));
    }
    expect(guard.canActivate(contextFor('2.2.2.2'))).toBe(true);
  });
});
