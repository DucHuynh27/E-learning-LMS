"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ApiError,
  createPost,
  createThread,
  getThread,
  listThreads,
  resolveThread,
  type QnaThread,
  type QnaThreadDetail,
  type Session,
} from "@/lib/learning-api";

function errorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : error instanceof Error
      ? error.message
      : "Thao tác không thành công.";
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

export function QnaSection({
  courseId,
  session,
  canResolve,
}: {
  courseId: string;
  session: Session;
  canResolve: boolean;
}) {
  const token = session.accessToken;
  const [threads, setThreads] = useState<QnaThread[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [reply, setReply] = useState("");
  const [detail, setDetail] = useState<QnaThreadDetail | null>(null);

  const loadList = useCallback(async () => {
    setError("");
    try {
      const data = await listThreads(token, courseId);
      setThreads(data.items);
    } catch (caught) {
      setThreads([]);
      setError(errorMessage(caught));
    }
  }, [courseId, token]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const data = await listThreads(token, courseId);
        if (!active) return;
        setThreads(data.items);
        setError("");
      } catch (caught) {
        if (!active) return;
        setThreads([]);
        setError(errorMessage(caught));
      }
    })();
    return () => {
      active = false;
    };
  }, [courseId, token]);

  async function submitThread(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !title.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const created = await createThread(token, courseId, {
        title: title.trim(),
      });
      setTitle("");
      setNotice("Đã gửi câu hỏi.");
      await loadList();
      await openThread(created.id);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function openThread(threadId: string) {
    setBusy(true);
    setError("");
    try {
      setDetail(await getThread(token, threadId));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function submitReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !reply.trim() || !detail) return;
    setBusy(true);
    setError("");
    try {
      await createPost(token, detail.thread.id, reply.trim());
      setReply("");
      setDetail(await getThread(token, detail.thread.id));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function markResolved() {
    if (busy || !detail) return;
    setBusy(true);
    setError("");
    try {
      await resolveThread(token, detail.thread.id);
      setDetail(await getThread(token, detail.thread.id));
      await loadList();
      setNotice("Đã đánh dấu đã giải quyết.");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="site-panel mt-7 p-5" aria-labelledby="qna-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="qna-heading" className="text-xl font-semibold">
          Hỏi đáp khoá học
        </h2>
        {detail && (
          <Button variant="outline" onClick={() => setDetail(null)}>
            ← Danh sách câu hỏi
          </Button>
        )}
      </div>

      {notice && (
        <p role="status" className="mt-3 text-sm text-primary">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {detail ? (
        <div className="mt-4 space-y-4">
          <article className="rounded-lg border bg-muted/20 p-4">
            <h3 className="font-semibold break-words">{detail.thread.title}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatDate(detail.thread.createdAt)}
              {detail.thread.resolved && (
                <span className="ml-2 rounded bg-primary/10 px-2 py-0.5 text-primary">
                  Đã giải quyết
                </span>
              )}
            </p>
          </article>

          {detail.posts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa có trả lời.</p>
          ) : (
            <ul className="space-y-3">
              {detail.posts.map((post) => (
                <li key={post.id} className="rounded-lg border p-3">
                  <p className="whitespace-pre-wrap text-sm leading-6">
                    {post.content}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatDate(post.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={submitReply} className="space-y-2">
            <textarea
              aria-label="Nội dung trả lời"
              className="min-h-24 w-full rounded-lg border border-input bg-background p-3 text-sm leading-6"
              maxLength={5000}
              placeholder="Viết trả lời…"
              value={reply}
              onChange={(event) => setReply(event.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy || !reply.trim()}>
                {busy ? "Đang gửi…" : "Gửi trả lời"}
              </Button>
              {canResolve && !detail.thread.resolved && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void markResolved()}
                >
                  Đánh dấu đã giải quyết
                </Button>
              )}
            </div>
          </form>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <form onSubmit={submitThread} className="flex flex-wrap items-end gap-2">
            <label className="grid min-w-0 flex-1 gap-2 text-sm font-medium">
              Đặt câu hỏi
              <Input
                maxLength={200}
                required
                placeholder="Ví dụ: Làm sao để đạt chứng chỉ?"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            <Button type="submit" disabled={busy || !title.trim()}>
              {busy ? "Đang gửi…" : "Gửi câu hỏi"}
            </Button>
          </form>

          {threads === null ? (
            <p role="status" className="text-sm text-muted-foreground">
              Đang tải hỏi đáp…
            </p>
          ) : threads.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Chưa có câu hỏi nào. Hãy là người đầu tiên đặt câu hỏi.
            </p>
          ) : (
            <ul className="divide-y">
              {threads.map((thread) => (
                <li key={thread.id}>
                  <button
                    type="button"
                    className="flex w-full flex-wrap items-center justify-between gap-2 py-3 text-left hover:text-primary"
                    onClick={() => void openThread(thread.id)}
                  >
                    <span className="break-words">
                      {thread.title}
                      {thread.resolved && (
                        <span className="ml-2 rounded bg-primary/10 px-2 py-0.5 text-xs text-primary">
                          Đã giải quyết
                        </span>
                      )}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(thread.createdAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
