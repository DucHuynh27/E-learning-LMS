import { Injectable, Inject, ForbiddenException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Role } from '../user/user.entity.js';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface.js';

export interface CourseStudent {
  userId: string;
  fullName: string;
  email: string;
  status: string;
  progressPct: number;
  paid: boolean;
  enrolledAt: Date;
  completedAt: Date | null;
  bestScore: number | null;
  bestPassed: boolean | null;
  attempts: number;
  lastSubmittedAt: Date | null;
}

export interface CourseAnalytics {
  total: number;
  active: number;
  completed: number;
  paid: number;
  avgProgressPct: number;
  avgBestScore: number | null;
}

export interface StudentsQuery {
  page?: number;
  limit?: number;
  q?: string;
}

@Injectable()
export class InstructorService {
  constructor(@Inject(DataSource) private readonly source: DataSource) {}

  // Chỉ chủ khóa học (INSTRUCTOR) hoặc ADMIN được xem dữ liệu học viên của khóa.
  private async assertCourseManager(
    courseId: string,
    user: AuthenticatedUser,
  ): Promise<void> {
    const rows = await this.source.query<
      { instructorId: string }[]
    >('SELECT "instructorId" FROM "courses" WHERE "id" = $1', [courseId]);

    if (rows.length === 0) throw new NotFoundException('Course not found');

    const isOwner =
      user.role === Role.INSTRUCTOR && rows[0].instructorId === user.userId;
    if (user.role !== Role.ADMIN && !isOwner) {
      throw new ForbiddenException(
        'You do not have permission to view students for this course',
      );
    }
  }

  private readonly studentSelect = `
    SELECT e."userId" AS "userId", u."fullName" AS "fullName", u."email" AS "email",
           e."status" AS "status", e."progressPct" AS "progressPct",
           (e."paidAt" IS NOT NULL) AS "paid",
           e."enrolledAt" AS "enrolledAt", e."completedAt" AS "completedAt",
           stats."bestScore" AS "bestScore", stats."bestPassed" AS "bestPassed",
           stats."attempts" AS "attempts", stats."lastSubmittedAt" AS "lastSubmittedAt"
    FROM "enrolments" e
    JOIN "users" u ON u.id = e."userId"
    LEFT JOIN LATERAL (
      SELECT max(a."score") AS "bestScore",
             bool_or(a."passed") AS "bestPassed",
             count(*)::int AS "attempts",
             max(a."submittedAt") AS "lastSubmittedAt"
      FROM "quiz_attempts" a
      JOIN "quizzes" q ON q.id = a."quizId"
      JOIN "lessons" l ON l.id = q."lessonId"
      JOIN "sections" s ON s.id = l."sectionId"
      WHERE s."courseId" = e."courseId" AND a."userId" = e."userId"
        AND a."submittedAt" IS NOT NULL
    ) stats ON true
  `;

  async listStudents(
    courseId: string,
    user: AuthenticatedUser,
    query: StudentsQuery,
  ): Promise<{ items: CourseStudent[]; meta: { page: number; limit: number; total: number; totalPages: number } }> {
    await this.assertCourseManager(courseId, user);

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.q?.trim() ? `%${query.q.trim()}%` : null;

    const where = `
      WHERE e."courseId" = $1
        AND ($2::text IS NULL OR u."fullName" ILIKE $2 OR u."email" ILIKE $2)
    `;
    const countRows = await this.source.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM "enrolments" e JOIN "users" u ON u.id = e."userId" ${where}`,
      [courseId, search],
    );
    const total = countRows[0]?.count ?? 0;

    const items = await this.source.query<CourseStudent[]>(
      `${this.studentSelect} ${where} ORDER BY e."enrolledAt" DESC LIMIT $3 OFFSET $4`,
      [courseId, search, limit, (page - 1) * limit],
    );

    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async analytics(
    courseId: string,
    user: AuthenticatedUser,
  ): Promise<CourseAnalytics> {
    await this.assertCourseManager(courseId, user);

    const rows = await this.source.query<
      {
        total: number;
        active: number;
        completed: number;
        paid: number;
        avgProgressPct: number;
      }[]
    >(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE "status" = 'ACTIVE')::int AS active,
              count(*) FILTER (WHERE "status" = 'COMPLETED')::int AS completed,
              count(*) FILTER (WHERE "paidAt" IS NOT NULL)::int AS paid,
              coalesce(round(avg("progressPct")), 0)::int AS "avgProgressPct"
         FROM "enrolments" WHERE "courseId" = $1`,
      [courseId],
    );

    const scores = await this.source.query<{ avgBestScore: number | null }[]>(
      `SELECT round(avg(best))::int AS "avgBestScore" FROM (
         SELECT max(a."score") AS best
           FROM "quiz_attempts" a
           JOIN "quizzes" q ON q.id = a."quizId"
           JOIN "lessons" l ON l.id = q."lessonId"
           JOIN "sections" s ON s.id = l."sectionId"
           JOIN "enrolments" e ON e."courseId" = s."courseId" AND e."userId" = a."userId"
          WHERE s."courseId" = $1 AND a."submittedAt" IS NOT NULL
          GROUP BY a."userId"
       ) t`,
      [courseId],
    );

    const base = rows[0] ?? {
      total: 0,
      active: 0,
      completed: 0,
      paid: 0,
      avgProgressPct: 0,
    };

    return { ...base, avgBestScore: scores[0]?.avgBestScore ?? null };
  }

  private csvCell(value: string | number | boolean | null | undefined): string {
    const text = value == null ? '' : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  async exportCsv(
    courseId: string,
    user: AuthenticatedUser,
  ): Promise<string> {
    await this.assertCourseManager(courseId, user);

    const items = await this.source.query<CourseStudent[]>(
      `${this.studentSelect} WHERE e."courseId" = $1 ORDER BY e."enrolledAt" DESC`,
      [courseId],
    );

    const header = [
      'Ho ten',
      'Email',
      'Trang thai',
      'Tien do (%)',
      'Da thanh toan',
      'Diem cao nhat',
      'So lan thi',
      'Nop gan nhat',
      'Ghi danh luc',
      'Hoan thanh luc',
    ];

    const formatDate = (value: Date | null) =>
      value ? new Date(value).toISOString() : '';

    const lines = items.map((s) =>
      [
        s.fullName,
        s.email,
        s.status,
        s.progressPct,
        s.paid ? 'Co' : 'Khong',
        s.bestScore ?? '',
        s.attempts,
        formatDate(s.lastSubmittedAt),
        formatDate(s.enrolledAt),
        formatDate(s.completedAt),
      ]
        .map((cell) => this.csvCell(cell))
        .join(','),
    );

    return [header.join(','), ...lines].join('\n');
  }
}
