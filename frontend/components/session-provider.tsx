"use client";

import {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { Session } from "@/lib/learning-api";

const STORAGE_KEY = "lms-session";

// Store nhỏ đọc/ghi localStorage, dùng useSyncExternalStore để tránh setState trong effect
// và tránh lệch hydration. Trước đây phiên chỉ nằm trong bộ nhớ nên F5 là mất đăng nhập.
let current: Session | null = null;
let loaded = false;
const listeners = new Set<() => void>();

function readSession(): Session | null {
  if (!loaded) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      current = isSession(parsed) ? parsed : null;
    } catch {
      current = null;
    }
    loaded = true;
  }
  return current;
}

function isSession(value: unknown): value is Session {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<Session>;
  return (
    typeof candidate.accessToken === "string" &&
    typeof candidate.refreshToken === "string" &&
    typeof candidate.user?.id === "string" &&
    typeof candidate.user.fullName === "string" &&
    typeof candidate.user.email === "string" &&
    typeof candidate.user.role === "string"
  );
}

function notifyListeners(): void {
  listeners.forEach((listener) => listener());
}

function handleStorage(event: StorageEvent): void {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    current = isSession(parsed) ? parsed : null;
  } catch {
    current = null;
  }
  loaded = true;
  notifyListeners();
}

function writeSession(next: Session | null): void {
  current = isSession(next) ? next : null;
  loaded = true;
  try {
    if (current) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage có thể bị chặn */
  }
  notifyListeners();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0)
      window.removeEventListener("storage", handleStorage);
  };
}

const getServerSnapshot = (): Session | null => null;

const SessionContext = createContext<{
  session: Session | null;
  setSession: (session: Session | null) => void;
} | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const session = useSyncExternalStore(
    subscribe,
    readSession,
    getServerSnapshot,
  );
  const setSession = useCallback((next: Session | null) => writeSession(next), []);

  return (
    <SessionContext.Provider value={{ session, setSession }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error("SessionProvider is missing");
  return context;
}
