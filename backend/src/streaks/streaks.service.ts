import { Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface.js';

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  studiedToday: boolean;
  lastStudyDate: string | null;
}

const TIME_ZONE = 'Asia/Ho_Chi_Minh';

function dayNumber(day: string): number {
  const [year, month, date] = day.split('-').map(Number);
  return Math.floor(Date.UTC(year, month - 1, date) / 86_400_000);
}

function todayInTimeZone(): string {
  // en-CA cho định dạng YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(
    new Date(),
  );
}

@Injectable()
export class StreaksService {
  constructor(@Inject(DataSource) private readonly source: DataSource) {}

  async summary(user: AuthenticatedUser): Promise<StreakSummary> {
    // Streak tính theo NGÀY có ít nhất 1 bài học hoàn thành (không phải chỉ đăng nhập).
    const rows = await this.source.query<{ day: string }[]>(
      `SELECT DISTINCT (("completedAt" AT TIME ZONE $2)::date)::text AS day
         FROM "lesson_progress"
        WHERE "userId" = $1 AND "completed" = true AND "completedAt" IS NOT NULL
        ORDER BY day DESC`,
      [user.userId, TIME_ZONE],
    );
    const days = rows.map((row) => row.day);
    if (days.length === 0) {
      return {
        currentStreak: 0,
        longestStreak: 0,
        studiedToday: false,
        lastStudyDate: null,
      };
    }

    const numbers = days.map(dayNumber);
    const today = dayNumber(todayInTimeZone());
    const studiedToday = numbers[0] === today;

    // Chuỗi hiện tại: còn sống nếu ngày gần nhất là hôm nay hoặc hôm qua.
    let currentStreak = 0;
    if (numbers[0] === today || numbers[0] === today - 1) {
      currentStreak = 1;
      for (let i = 1; i < numbers.length; i++) {
        if (numbers[i] === numbers[i - 1] - 1) currentStreak++;
        else break;
      }
    }

    // Chuỗi dài nhất trong toàn bộ lịch sử.
    let longestStreak = 1;
    let run = 1;
    for (let i = 1; i < numbers.length; i++) {
      if (numbers[i] === numbers[i - 1] - 1) {
        run++;
        if (run > longestStreak) longestStreak = run;
      } else {
        run = 1;
      }
    }

    return {
      currentStreak,
      longestStreak,
      studiedToday,
      lastStudyDate: days[0],
    };
  }
}
