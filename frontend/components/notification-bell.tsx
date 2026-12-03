"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/components/session-provider";
import {
  listNotifications,
  markNotificationRead,
  type AppNotification,
} from "@/lib/learning-api";

function describe(notification: AppNotification): string {
  switch (notification.type) {
    case "qna.reply":
      return "Có trả lời mới trong Hỏi đáp của khoá học.";
    case "qna.resolved":
      return "Câu hỏi của bạn đã được đánh dấu giải quyết.";
    case "certificate.issued":
      return "Bạn vừa nhận được chứng chỉ.";
    default:
      return notification.type;
  }
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
}

export function NotificationBell() {
  const { session } = useSession();
  const token = session?.accessToken;
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    let active = true;
    void listNotifications(token, false)
      .then((data) => {
        if (active) setItems(data.items);
      })
      .catch(() => {
        if (active) setItems([]);
      });
    return () => {
      active = false;
    };
  }, [token]);

  if (!session) return null;
  const unread = items.filter((item) => !item.read).length;

  async function openMenu() {
    setOpen((current) => !current);
    if (!token) return;
    setError("");
    try {
      const data = await listNotifications(token, false);
      setItems(data.items);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không tải được thông báo.");
    }
  }

  async function markRead(id: string) {
    if (!token) return;
    try {
      await markNotificationRead(token, id);
      setItems((current) => current.filter((item) => item.id !== id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không cập nhật được.");
    }
  }

  return (
    <div className="relative">
      <Button
        aria-label={unread > 0 ? `Thông báo (${unread} chưa đọc)` : "Thông báo"}
        aria-expanded={open}
        variant="ghost"
        onClick={() => void openMenu()}
      >
        <Bell className="size-5" aria-hidden="true" />
        {unread > 0 && (
          <span className="ml-1 rounded-full bg-destructive px-1.5 text-xs font-semibold text-white">
            {unread}
          </span>
        )}
      </Button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-2 w-80 max-w-[90vw] rounded-xl border bg-background p-2 shadow-lg"
        >
          <p className="px-2 py-1 text-sm font-semibold">Thông báo chưa đọc</p>
          {error && (
            <p role="alert" className="px-2 py-1 text-sm text-destructive">
              {error}
            </p>
          )}
          {items.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">
              Không có thông báo mới.
            </p>
          ) : (
            <ul className="max-h-80 overflow-auto">
              {items.map((item) => (
                <li key={item.id} className="border-t first:border-t-0">
                  <button
                    type="button"
                    role="menuitem"
                    className="flex w-full flex-col gap-1 px-2 py-2 text-left hover:bg-muted/50"
                    onClick={() => void markRead(item.id)}
                  >
                    <span className="text-sm">{describe(item)}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(item.createdAt)} · bấm để đánh dấu đã đọc
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
