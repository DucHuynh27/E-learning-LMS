"use client";

import { useState } from "react";
import { Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/learning-api";

interface PreviewVideo {
  videoId: string;
  title: string;
  durationSec: number;
  thumbnail: string | null;
  url: string;
  isExercise: boolean;
}

interface Preview {
  playlistId: string;
  videos: PreviewVideo[];
}

function formatDuration(seconds: number): string {
  if (!seconds) return "—";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function YoutubeImportPanel({
  courseId,
  token,
  sections,
  onImported,
}: {
  courseId: string;
  token: string;
  sections: { id: string; title: string }[];
  onImported: () => void;
}) {
  const [url, setUrl] = useState("");
  const [videos, setVideos] = useState<PreviewVideo[]>();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState<string>("new");
  const [sectionTitle, setSectionTitle] = useState("Bài giảng YouTube");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    setVideos(undefined);
    try {
      const preview = await api<Preview>(
        `/youtube/playlist?url=${encodeURIComponent(url)}`,
        token,
      );
      setVideos(preview.videos);
      // Mặc định chọn các bài giảng, bỏ chọn video bị nhận diện là bài tập.
      setSelected(
        new Set(preview.videos.filter((v) => !v.isExercise).map((v) => v.videoId)),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không tải được playlist.");
    } finally {
      setBusy(false);
    }
  }

  function toggle(videoId: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(videoId)) next.delete(videoId);
      else next.add(videoId);
      return next;
    });
  }

  async function importVideos() {
    if (busy || !videos) return;
    const chosen = videos.filter((v) => selected.has(v.videoId));
    if (chosen.length === 0) {
      setError("Chọn ít nhất một video để import.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api<{ created: number; skipped: number }>(
        `/courses/${courseId}/youtube-import`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            ...(target === "new" ? { sectionTitle } : { sectionId: target }),
            videos: chosen.map((v) => ({
              videoId: v.videoId,
              title: v.title,
              durationSec: v.durationSec,
            })),
          }),
        },
      );
      setNotice(
        `Đã thêm ${result.created} bài${result.skipped ? `, bỏ qua ${result.skipped} video trùng` : ""}.`,
      );
      setVideos(undefined);
      setUrl("");
      onImported();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không import được.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border bg-muted/20 p-4">
      <div className="flex items-center gap-2">
        <Video className="size-5 text-red-600" aria-hidden="true" />
        <h3 className="font-semibold">Nhập bài giảng từ YouTube</h3>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Dán link một <strong>danh sách phát (playlist)</strong> để kéo về. Video trùng sẽ bị bỏ qua; video bị nhận diện là bài tập mặc định không chọn.
      </p>

      <form
        className="mt-3 flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void load();
        }}
      >
        <Input
          aria-label="Link playlist YouTube"
          placeholder="https://www.youtube.com/playlist?list=..."
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          className="min-w-56 flex-1"
        />
        <Button type="submit" variant="outline" disabled={busy || !url.trim()}>
          {busy ? "Đang tải…" : "Tải danh sách"}
        </Button>
      </form>

      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-3 text-sm text-emerald-700 dark:text-emerald-300">
          {notice}
        </p>
      )}

      {videos && (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-muted-foreground">
            {videos.length} video · đã chọn {selected.size}
            {videos.some((v) => v.isExercise) &&
              ` · ${videos.filter((v) => v.isExercise).length} nghi là bài tập`}
          </p>
          <ul className="max-h-80 divide-y overflow-y-auto rounded-lg border bg-background">
            {videos.map((video) => (
              <li key={video.videoId} className="flex items-center gap-3 p-2">
                <input
                  type="checkbox"
                  checked={selected.has(video.videoId)}
                  onChange={() => toggle(video.videoId)}
                  aria-label={`Chọn ${video.title}`}
                  className="size-4"
                />
                <span className="min-w-0 flex-1 truncate text-sm">{video.title}</span>
                {video.isExercise && (
                  <span className="rounded bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                    Bài tập
                  </span>
                )}
                <span className="text-xs text-muted-foreground">
                  {formatDuration(video.durationSec)}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1 text-sm font-medium">
              Thêm vào
              <select
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
                value={target}
                onChange={(event) => setTarget(event.target.value)}
              >
                <option value="new">Chương mới</option>
                {sections.map((section) => (
                  <option key={section.id} value={section.id}>
                    {section.title}
                  </option>
                ))}
              </select>
            </label>
            {target === "new" && (
              <label className="grid gap-1 text-sm font-medium">
                Tên chương mới
                <Input
                  value={sectionTitle}
                  onChange={(event) => setSectionTitle(event.target.value)}
                  maxLength={200}
                  className="min-w-48"
                />
              </label>
            )}
            <Button onClick={importVideos} disabled={busy || selected.size === 0}>
              Import {selected.size} bài
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
