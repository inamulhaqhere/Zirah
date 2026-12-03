"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import { cn } from "./cn";

export type ToastTone = "success" | "error" | "info";

export interface ToastAction {
  label: string;
  run: () => void | Promise<void>;
}

export interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
  /** A single undo-style action; the toast stays up longer when one is present. */
  action?: ToastAction;
  /** Milliseconds before auto-dismiss (default 6s, or 9s with an action). */
  duration?: number;
}

interface ToastRecord extends ToastInput {
  id: number;
  /** Resolved lifetime, used to draw the countdown rule. */
  life: number;
}

interface ToastContextValue {
  push: (input: ToastInput) => number;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONES: Record<ToastTone, { icon: typeof Info; className: string }> = {
  success: { icon: CheckCircle2, className: "text-success-700" },
  error: { icon: TriangleAlert, className: "text-red-700" },
  info: { icon: Info, className: "text-accent" },
};

/**
 * One toast stack per portal. Actions that change data call `push` with the
 * result and an optional undo; the live region is polite so a screen reader
 * hears the outcome without having its current sentence interrupted.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const counter = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (input: ToastInput) => {
      const id = ++counter.current;
      const duration = input.duration ?? (input.action ? 9000 : 6000);
      setToasts((list) => [...list.slice(-4), { ...input, id, life: duration }]);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), duration)
      );
      return id;
    },
    [dismiss]
  );

  useEffect(() => {
    const current = timers.current;
    return () => {
      for (const timer of current.values()) clearTimeout(timer);
      current.clear();
    };
  }, []);

  const value = useMemo(() => ({ push, dismiss }), [push, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-3 bottom-20 z-[70] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-96"
      >
        {toasts.length > 3 && (
          <p className="pointer-events-none self-end rounded-full bg-ink/80 px-2.5 py-0.5 text-xs font-semibold text-white">
            +{toasts.length - 3} more
          </p>
        )}
        {toasts.slice(-3).map((toast) => {
          const { icon: Icon, className } = TONES[toast.tone ?? "info"];
          return (
            <div
              key={toast.id}
              role="status"
              className="pointer-events-auto relative flex animate-zirah-rise items-start gap-3 overflow-hidden rounded-card border border-line bg-surface p-3 text-ink shadow-lift"
            >
              <Icon className={cn("mt-0.5 size-5 shrink-0", className)} strokeWidth={1.9} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{toast.title}</p>
                {toast.description && <p className="mt-0.5 text-sm text-muted">{toast.description}</p>}
                {toast.action && (
                  <button
                    type="button"
                    onClick={async () => {
                      dismiss(toast.id);
                      await toast.action?.run();
                    }}
                    className="mt-2 inline-flex h-9 items-center rounded-control border border-line px-3 text-sm font-semibold text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    {toast.action.label}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-control text-muted transition-colors hover:bg-mist hover:text-ink"
              >
                <X className="size-4" strokeWidth={2} aria-hidden />
              </button>
              <span
                aria-hidden
                className="toast-countdown absolute inset-x-0 bottom-0 h-0.5 origin-left bg-accent/50"
                style={{ animationDuration: `${toast.life}ms` }}
              />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside <ToastProvider>.");
  return context;
}
