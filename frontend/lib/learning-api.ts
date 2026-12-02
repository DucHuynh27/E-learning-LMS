export interface Session {
  accessToken: string;
  refreshToken: string;
  user: { id: string; fullName: string; email: string; role: string };
}

export function canManageCourses(session: Session | null): boolean {
  return session?.user.role === "INSTRUCTOR" || session?.user.role === "ADMIN";
}

export interface LessonProgress {
  lessonId: string;
  watchedSec: number;
  completed: boolean;
  completedAt: string | null;
}

export interface CourseProgress {
  progressPct: number;
  lessons: LessonProgress[];
}
export interface Certificate {
  serialNo: string;
  courseId: string;
  userId: string;
  issuedAt: string;
}
export interface Question {
  id: string;
  content: string;
  options: { id: string; content: string }[];
}
export interface Quiz {
  id: string;
  passScore: number;
  timeLimitSec: number | null;
  questions: Question[];
}
export interface Attempt {
  attemptId: string;
  questions: Question[];
  startedAt: string;
  expiresAt: string | null;
}
export interface AttemptResult {
  attemptId: string;
  score: number;
  passed: boolean;
  submittedAt: string;
}
export interface Health {
  status: string;
  checks: { postgres: boolean; redis: boolean; minio: boolean };
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function isApiEnvelope(payload: unknown): payload is { data: unknown } {
  return (
    typeof payload === "object" &&
    payload !== null &&
    Object.hasOwn(payload, "data")
  );
}

export async function api<T>(
  path: string,
  token?: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body) headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error("Chưa kết nối được backend. Vui lòng thử lại sau.");
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status >= 500 && !payload) {
      throw new ApiError(
        "Không kết nối được máy chủ LMS. Hãy kiểm tra backend NestJS đang chạy rồi thử lại.",
        response.status,
      );
    }
    const message = Array.isArray(payload?.message)
      ? payload.message.join(" · ")
      : payload?.message;
    throw new ApiError(
      message || `Yêu cầu không thành công (${response.status}).`,
      response.status,
    );
  }
  // 204 No Content / body rỗng (vd DELETE) không có envelope — coi như thành công, không trả dữ liệu.
  if (response.status === 204 || payload === null) {
    return undefined as T;
  }
  if (!isApiEnvelope(payload)) {
    throw new ApiError(
      "Phản hồi từ máy chủ LMS không đúng định dạng.",
      response.status,
    );
  }
  return payload.data as T;
}
