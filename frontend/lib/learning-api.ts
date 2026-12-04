import { readSession, writeSession } from "./session-store";
import type { Session } from "./session-store";

export type { Session } from "./session-store";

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
  paid?: boolean;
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

// Đổi access token hết hạn bằng refresh token; gộp các lần gọi song song thành một request.
let refreshInFlight: Promise<Session | null> | null = null;

async function refreshSession(): Promise<Session | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const session = readSession();
      if (!session?.refreshToken) return null;
      const response = await fetch("/api/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: session.refreshToken }),
        cache: "no-store",
      });
      if (!response.ok) {
        writeSession(null);
        return null;
      }
      const payload: unknown = await response.json().catch(() => null);
      const next = isApiEnvelope(payload) ? (payload.data as Session) : null;
      if (!next?.accessToken || !next.refreshToken) {
        writeSession(null);
        return null;
      }
      writeSession(next);
      return next;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export function api<T>(
  path: string,
  token?: string,
  init: RequestInit = {},
): Promise<T> {
  return requestApi<T>(path, token, init, false);
}

async function requestApi<T>(
  path: string,
  token: string | undefined,
  init: RequestInit,
  retried: boolean,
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

  // Access token hết hạn: refresh rồi thử lại một lần, tránh lỗi "Unauthorized" trên UI.
  if (response.status === 401 && token && !retried && path !== "/auth/refresh") {
    const refreshed = await refreshSession();
    if (refreshed) {
      return requestApi<T>(path, refreshed.accessToken, init, true);
    }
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

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// ---------------- Q&A (Hỏi đáp) ----------------
export interface QnaThread {
  id: string;
  courseId: string;
  lessonId?: string | null;
  title: string;
  resolved: boolean;
  createdAt: string;
}
export interface QnaPost {
  id: string;
  threadId: string;
  content: string;
  createdAt: string;
}
export interface QnaThreadList {
  items: QnaThread[];
  meta: PageMeta;
}
export interface QnaThreadDetail {
  thread: QnaThread;
  posts: QnaPost[];
}

export function listThreads(
  token: string,
  courseId: string,
): Promise<QnaThreadList> {
  return api<QnaThreadList>(
    `/courses/${encodeURIComponent(courseId)}/threads?limit=50`,
    token,
  );
}

export function createThread(
  token: string,
  courseId: string,
  body: { title: string; lessonId?: string },
): Promise<QnaThread> {
  return api<QnaThread>(
    `/courses/${encodeURIComponent(courseId)}/threads`,
    token,
    { method: "POST", body: JSON.stringify(body) },
  );
}

export function getThread(
  token: string,
  threadId: string,
): Promise<QnaThreadDetail> {
  return api<QnaThreadDetail>(
    `/threads/${encodeURIComponent(threadId)}`,
    token,
  );
}

export function createPost(
  token: string,
  threadId: string,
  content: string,
): Promise<QnaPost> {
  return api<QnaPost>(`/threads/${encodeURIComponent(threadId)}/posts`, token, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}

export function resolveThread(
  token: string,
  threadId: string,
): Promise<QnaThread> {
  return api<QnaThread>(
    `/threads/${encodeURIComponent(threadId)}/resolve`,
    token,
    { method: "PATCH" },
  );
}

// ---------------- Notifications ----------------
export interface AppNotification {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  read: boolean;
  createdAt: string;
}
export interface NotificationList {
  items: AppNotification[];
  meta: PageMeta;
}

export function listNotifications(
  token: string,
  read?: boolean,
): Promise<NotificationList> {
  const query = read === undefined ? "" : `?read=${read}`;
  return api<NotificationList>(`/notifications/me${query}`, token);
}

export function markNotificationRead(
  token: string,
  id: string,
): Promise<AppNotification> {
  return api<AppNotification>(
    `/notifications/${encodeURIComponent(id)}/read`,
    token,
    { method: "PATCH" },
  );
}

// ---------------- Media (video) ----------------
export type VideoStatus = "PENDING" | "PROCESSING" | "READY" | "FAILED";
export interface LessonVideo {
  id: string;
  lessonId: string;
  status: VideoStatus;
  thumbnailKey: string | null;
  durationSec: number | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface VideoUploadTarget {
  uploadUrl: string;
  key: string;
  expiresInSec: number;
}
export interface VideoPlayback {
  url: string;
  expiresInSec: number;
}

export function getLessonVideo(
  token: string,
  lessonId: string,
): Promise<LessonVideo | null> {
  return api<LessonVideo>(
    `/lessons/${encodeURIComponent(lessonId)}/video`,
    token,
  ).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  });
}

export function createVideoUploadUrl(
  token: string,
  lessonId: string,
  contentType: string,
  sizeBytes?: number,
): Promise<VideoUploadTarget> {
  return api<VideoUploadTarget>(
    `/lessons/${encodeURIComponent(lessonId)}/video/upload-url`,
    token,
    { method: "POST", body: JSON.stringify({ contentType, sizeBytes }) },
  );
}

export function confirmVideoUpload(
  token: string,
  lessonId: string,
  key: string,
): Promise<LessonVideo> {
  return api<LessonVideo>(
    `/lessons/${encodeURIComponent(lessonId)}/video/confirm`,
    token,
    { method: "POST", body: JSON.stringify({ key }) },
  );
}

export function getVideoPlayback(
  token: string,
  videoId: string,
): Promise<VideoPlayback> {
  return api<VideoPlayback>(
    `/videos/${encodeURIComponent(videoId)}/playback`,
    token,
  );
}
