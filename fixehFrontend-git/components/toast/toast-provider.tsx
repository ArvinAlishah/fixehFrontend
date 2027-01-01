"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import "./toast.css";

export type ToastTone = "success" | "error" | "info";

type ToastItem = { id: number; tone: ToastTone; message: string };

type ToastApi = {
  notify: (message: string, tone?: ToastTone) => void;
  success: (message: string) => void;
  error: (message: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const MAX_TOASTS = 3;
const DURATION: Record<ToastTone, number> = { success: 4000, info: 4500, error: 6500 };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const schedule = useCallback(
    (id: number, tone: ToastTone) => {
      const timer = setTimeout(() => dismiss(id), DURATION[tone]);
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  const notify = useCallback(
    (message: string, tone: ToastTone = "info") => {
      if (!message.trim()) return;
      const id = nextId.current++;
      setToasts((current) => [...current.slice(-(MAX_TOASTS - 1)), { id, tone, message }]);
      schedule(id, tone);
    },
    [schedule],
  );

  const api = useMemo<ToastApi>(
    () => ({
      notify,
      success: (message: string) => notify(message, "success"),
      error: (message: string) => notify(message, "error"),
    }),
    [notify],
  );

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((timer) => clearTimeout(timer));
      map.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-region" role="region" aria-live="polite" aria-atomic="false" aria-label="پیام‌های سیستم">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast-${toast.tone}`}
            role={toast.tone === "error" ? "alert" : "status"}
            onMouseEnter={() => {
              const timer = timers.current.get(toast.id);
              if (timer) clearTimeout(timer);
            }}
            onMouseLeave={() => schedule(toast.id, toast.tone)}
          >
            <span className="toast-message">{toast.message}</span>
            <button
              type="button"
              className="toast-close"
              onClick={() => dismiss(toast.id)}
              aria-label="بستن پیام"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

const FALLBACK_TOAST: ToastApi = {
  notify: () => {},
  success: () => {},
  error: () => {},
};

export function useToast(): ToastApi {
  return useContext(ToastContext) ?? FALLBACK_TOAST;
}
