"use client";

import { useEffect, useState } from "react";
import { Flame } from "lucide-react";
import { useSession } from "@/components/session-provider";
import { api } from "@/lib/learning-api";

interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  studiedToday: boolean;
  lastStudyDate: string | null;
}

export function StreakCard() {
  const { session } = useSession();
  const token = session?.accessToken;
  const isStudent = session?.user.role === "STUDENT";
  const [streak, setStreak] = useState<StreakSummary>();

  useEffect(() => {
    if (!token || !isStudent) return;
    let active = true;
    void api<StreakSummary>("/streaks/me", token)
      .then((result) => {
        if (active) setStreak(result);
      })
      .catch(() => {
        /* không hiển thị streak nếu tải lỗi */
      });
    return () => {
      active = false;
    };
  }, [token, isStudent]);

  if (!isStudent || !streak) return null;

  return (
    <div className="site-panel mb-6 flex items-center gap-4 p-5">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-orange-500/10 text-orange-500">
        <Flame aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-lg font-semibold">
          {streak.currentStreak} ngày streak
        </p>
        <p className="text-sm text-muted-foreground">
          {streak.studiedToday
            ? "Hôm nay bạn đã hoàn thành bài học — cố giữ chuỗi nhé!"
            : "Hoàn thành ít nhất 1 bài học hôm nay để giữ streak."}
          {streak.longestStreak > 0 && ` · Dài nhất: ${streak.longestStreak} ngày`}
        </p>
      </div>
    </div>
  );
}
