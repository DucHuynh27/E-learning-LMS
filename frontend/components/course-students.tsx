"use client";

import { useEffect, useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError } from "@/lib/learning-api";

interface CourseStudent {
  userId: string;
  fullName: string;
  email: string;
  status: string;
  progressPct: number;
  paid: boolean;
  enrolledAt: string;
  completedAt: string | null;
  bestScore: number | null;
  bestPassed: boolean | null;
  attempts: number;
  lastSubmittedAt: string | null;
}

interface CourseAnalytics {
  total: number;
  active: number;
  completed: number;
  paid: number;
  avgProgressPct: number;
  avgBestScore: number | null;
}

interface StudentsPage {
  items: CourseStudent[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

const statusLabels: Record<string, string> = {
  ACTIVE: "Đang học",
  COMPLETED: "Hoàn thành",
  EXPIRED: "Hết hạn",
};

function formatDate(value: string | null): string {
  return value ? new Date(value).toLocaleDateString("vi-VN") : "—";
}

export function CourseStudents({
  courseId,
  token,
}: {
  courseId: string;
  token: string;
}) {
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<StudentsPage>();
  const [analytics, setAnalytics] = useState<CourseAnalytics>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page), limit: "10" });
    if (search) params.set("q", search);
    void api<StudentsPage>(`/courses/${courseId}/students?${params}`, token)
      .then((result) => {
        if (active) {
          setData(result);
          setError("");
        }
      })
      .catch((caught: unknown) => {
        if (active)
          setError(
            caught instanceof Error ? caught.message : "Không tải được học viên.",
          );
      });
    return () => {
      active = false;
    };
  }, [courseId, page, search, revision, token]);

  useEffect(() => {
    let active = true;
    void api<CourseAnalytics>(`/courses/${courseId}/analytics`, token)
      .then((result) => {
        if (active) setAnalytics(result);
      })
      .catch(() => {
        /* bảng vẫn dùng được nếu thẻ số liệu lỗi */
      });
    return () => {
      active = false;
    };
  }, [courseId, revision, token]);

  async function exportFile(format: "csv" | "xlsx") {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch(
        `/api/courses/${courseId}/students/export?format=${format}`,
        { headers: { authorization: `Bearer ${token}` } },
      );
      if (!response.ok)
        throw new ApiError("Không xuất được file.", response.status);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `hoc-vien-${courseId}.${format}`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không xuất được file.");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(userId: string, status: string) {
    try {
      await api(`/courses/${courseId}/students/${userId}`, token, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setRevision((current) => current + 1);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Không đổi được trạng thái.",
      );
    }
  }

  async function removeStudent(userId: string, fullName: string) {
    if (!window.confirm(`Xoá ${fullName} khỏi khóa học?`)) return;
    try {
      await api(`/courses/${courseId}/students/${userId}`, token, {
        method: "DELETE",
      });
      setRevision((current) => current + 1);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Không xoá được học viên.",
      );
    }
  }

  return (
    <div className="site-panel space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Học viên &amp; điểm số</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi ai đang học, tiến độ và kết quả quiz của khóa học này.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => exportFile("csv")}
          >
            <Download className="size-4" aria-hidden="true" />
            CSV
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => exportFile("xlsx")}
          >
            <Download className="size-4" aria-hidden="true" />
            Excel
          </Button>
        </div>
      </div>

      {analytics && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Tổng học viên", value: analytics.total },
            { label: "Đang học", value: analytics.active },
            { label: "Hoàn thành", value: analytics.completed },
            { label: "Tiến độ TB", value: `${analytics.avgProgressPct}%` },
            {
              label: "Điểm TB cao nhất",
              value: analytics.avgBestScore ?? "—",
            },
            { label: "Đã thanh toán", value: analytics.paid },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-muted/40 px-4 py-3">
              <dt className="text-xs text-muted-foreground">{item.label}</dt>
              <dd className="mt-1 text-lg font-semibold">{item.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSearch(query.trim());
        }}
      >
        <Input
          aria-label="Tìm học viên"
          placeholder="Tìm theo tên hoặc email"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="min-w-48 flex-1"
        />
        <Button type="submit" variant="outline">
          Tìm
        </Button>
      </form>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {!data && !error && <p role="status">Đang tải học viên…</p>}

      {data && data.items.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Chưa có học viên nào khớp.
        </p>
      )}

      {data && data.items.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[52rem] text-left text-sm">
            <thead>
              <tr className="border-b text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-3">Học viên</th>
                <th className="py-2 pr-3">Trạng thái</th>
                <th className="py-2 pr-3">Tiến độ</th>
                <th className="py-2 pr-3">Thanh toán</th>
                <th className="py-2 pr-3">Điểm cao nhất</th>
                <th className="py-2 pr-3">Lượt thi</th>
                <th className="py-2 pr-3">Nộp gần nhất</th>
                <th className="py-2 pr-3">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((student) => (
                <tr key={student.userId} className="border-b last:border-0">
                  <td className="py-2 pr-3">
                    <span className="font-medium">{student.fullName}</span>
                    <span className="block text-xs text-muted-foreground">
                      {student.email}
                    </span>
                  </td>
                  <td className="py-2 pr-3">
                    <select
                      aria-label={`Trạng thái của ${student.fullName}`}
                      className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                      value={student.status}
                      onChange={(event) =>
                        changeStatus(student.userId, event.target.value)
                      }
                    >
                      {Object.entries(statusLabels).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2 pr-3">{student.progressPct}%</td>
                  <td className="py-2 pr-3">
                    {student.paid ? (
                      <span className="text-emerald-700 dark:text-emerald-300">
                        Đã trả
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Chưa</span>
                    )}
                  </td>
                  <td className="py-2 pr-3">
                    {student.bestScore ?? "—"}
                    {student.bestPassed === true && (
                      <span className="ml-1 text-xs text-emerald-700 dark:text-emerald-300">
                        đạt
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3">{student.attempts}</td>
                  <td className="py-2 pr-3">
                    {formatDate(student.lastSubmittedAt)}
                  </td>
                  <td className="py-2 pr-3">
                    <Button
                      variant="destructive"
                      size="sm"
                      aria-label={`Xoá ${student.fullName} khỏi khóa học`}
                      onClick={() =>
                        removeStudent(student.userId, student.fullName)
                      }
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      Xoá
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.meta.totalPages > 1 && (
        <nav className="flex items-center gap-2" aria-label="Phân trang học viên">
          <Button
            variant="outline"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            Trang trước
          </Button>
          <span className="text-xs text-muted-foreground">
            {page} / {data.meta.totalPages}
          </span>
          <Button
            variant="outline"
            disabled={page >= data.meta.totalPages}
            onClick={() => setPage(page + 1)}
          >
            Trang sau
          </Button>
        </nav>
      )}
    </div>
  );
}
