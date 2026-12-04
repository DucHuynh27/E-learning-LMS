export interface Session {
  accessToken: string;
  refreshToken: string;
  user: { id: string; fullName: string; email: string; role: string };
}

const STORAGE_KEY = "lms-session";

let current: Session | null = null;
let loaded = false;
const listeners = new Set<() => void>();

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

export function readSession(): Session | null {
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

export function writeSession(next: Session | null): void {
  current = isSession(next) ? next : null;
  loaded = true;
  try {
    if (current)
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage có thể bị chặn */
  }
  notifyListeners();
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0)
      window.removeEventListener("storage", handleStorage);
  };
}

export function getServerSnapshot(): Session | null {
  return null;
}
