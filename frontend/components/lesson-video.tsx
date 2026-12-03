"use client";

import { useEffect, useState } from "react";
import {
  getLessonVideo,
  getVideoPlayback,
  type Session,
  type VideoStatus,
} from "@/lib/learning-api";

interface ContentSource {
  kind: "youtube" | "file";
  src: string;
}

// Liên kết cũ (lesson.content) vẫn được hỗ trợ làm phương án dự phòng.
function contentSource(value: string | null): ContentSource | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.hostname === "youtu.be") {
      const id = url.pathname.slice(1);
      return id
        ? { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` }
        : null;
    }
    if (["www.youtube.com", "youtube.com", "m.youtube.com"].includes(url.hostname)) {
      const id =
        url.pathname === "/watch"
          ? url.searchParams.get("v")
          : url.pathname.startsWith("/embed/")
            ? url.pathname.split("/")[2]
            : null;
      return id
        ? { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` }
        : null;
    }
    return /\.mp4$/i.test(url.pathname) ? { kind: "file", src: url.href } : null;
  } catch {
    return null;
  }
}

const statusLabels: Record<VideoStatus, string> = {
  PENDING: "đang chờ tải lên",
  PROCESSING: "đang xử lý",
  READY: "sẵn sàng",
  FAILED: "xử lý lỗi",
};

export function LessonVideo({
  lessonId,
  title,
  contentUrl,
  session,
}: {
  lessonId: string;
  title: string;
  contentUrl: string | null;
  session: Session;
}) {
  const token = session.accessToken;
  const [state, setState] = useState<"loading" | "youtube" | "file" | "none">(
    "loading",
  );
  const [src, setSrc] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      const fallback = contentSource(contentUrl);
      try {
        const video = await getLessonVideo(token, lessonId);
        if (!active) return;
        if (video && video.status === "READY") {
          const playback = await getVideoPlayback(token, video.id);
          if (!active) return;
          setSrc(playback.url);
          setState("file");
          return;
        }
        if (video && fallback) {
          setNote(`Video đang ${statusLabels[video.status]}. Tạm phát liên kết cũ.`);
        } else if (video) {
          setNote(`Video đang ${statusLabels[video.status]}.`);
        }
        if (fallback) {
          setSrc(fallback.src);
          setState(fallback.kind);
          return;
        }
        setState("none");
      } catch {
        if (!active) return;
        if (fallback) {
          setSrc(fallback.src);
          setState(fallback.kind);
          return;
        }
        setState("none");
      }
    })();
    return () => {
      active = false;
    };
  }, [contentUrl, lessonId, token]);

  return (
    <div className="mt-4 overflow-hidden rounded-xl bg-black">
      {state === "loading" ? (
        <p className="p-4 text-sm text-white/80">Đang tải video…</p>
      ) : state === "youtube" ? (
        <iframe
          className="aspect-video w-full"
          src={src}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : state === "file" ? (
        <video
          className="aspect-video w-full"
          controls
          preload="metadata"
          src={src}
        >
          Trình duyệt không hỗ trợ phát video.
        </video>
      ) : (
        <p className="p-4 text-sm text-white">Video chưa có liên kết hợp lệ.</p>
      )}
      {note && <p className="bg-black/80 px-4 py-2 text-xs text-white/70">{note}</p>}
    </div>
  );
}
