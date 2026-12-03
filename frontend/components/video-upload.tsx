"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ApiError,
  confirmVideoUpload,
  createVideoUploadUrl,
  getLessonVideo,
  type LessonVideo,
  type VideoStatus,
} from "@/lib/learning-api";

const statusLabels: Record<VideoStatus, string> = {
  PENDING: "Đang chờ tải lên",
  PROCESSING: "Đang xử lý (sinh ảnh thu nhỏ)",
  READY: "Sẵn sàng phát",
  FAILED: "Xử lý lỗi",
};

export function VideoUpload({
  lessonId,
  token,
}: {
  lessonId: string;
  token: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [video, setVideo] = useState<LessonVideo | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    try {
      setVideo(await getLessonVideo(token, lessonId));
    } catch {
      setVideo(null);
    }
  }, [lessonId, token]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const current = await getLessonVideo(token, lessonId);
        if (active) setVideo(current);
      } catch {
        if (active) setVideo(null);
      }
    })();
    return () => {
      active = false;
    };
  }, [lessonId, token]);

  // Còn đang xử lý thì tự cập nhật trạng thái.
  useEffect(() => {
    if (video?.status !== "PROCESSING" && video?.status !== "PENDING") return;
    const timer = setInterval(() => void refresh(), 4000);
    return () => clearInterval(timer);
  }, [refresh, video?.status]);

  async function upload() {
    const file = inputRef.current?.files?.[0];
    if (!file || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const contentType = file.type || "video/mp4";
      const target = await createVideoUploadUrl(
        token,
        lessonId,
        contentType,
        file.size,
      );
      const put = await fetch(target.uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": contentType },
      });
      if (!put.ok) {
        throw new Error(`Tải tệp lên kho lưu trữ thất bại (${put.status}).`);
      }
      const confirmed = await confirmVideoUpload(token, lessonId, target.key);
      setVideo(confirmed);
      setNotice("Đã tải lên, video đang được xử lý.");
      if (inputRef.current) inputRef.current.value = "";
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : caught instanceof Error
            ? caught.message
            : "Tải video thất bại.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border bg-muted/20 p-4">
      <h4 className="text-sm font-semibold">Video bài học (tải lên MinIO)</h4>
      <p className="mt-1 text-xs text-muted-foreground">
        {video === undefined
          ? "Đang kiểm tra video…"
          : video
            ? `Trạng thái: ${statusLabels[video.status]}${
                video.durationSec ? ` · ${video.durationSec}s` : ""
              }${video.error ? ` · ${video.error}` : ""}`
            : "Chưa có video nào cho bài học này."}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input
          accept="video/*"
          aria-label="Chọn tệp video"
          className="text-sm"
          ref={inputRef}
          type="file"
        />
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => void upload()}
        >
          {busy ? "Đang tải lên…" : video ? "Tải lại video" : "Tải video lên"}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => void refresh()}>
          Làm mới trạng thái
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-2 text-sm text-primary">
          {notice}
        </p>
      )}
    </div>
  );
}
