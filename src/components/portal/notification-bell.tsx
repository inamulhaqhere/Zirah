"use client";

// Bell in the portal header: unread count, recent notifications, mark-as-read.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { apiGet, apiSend } from "@/lib/client/api";

type NotificationRow = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  href: string | null;
  createdAt: string;
  readAt: string | null;
};

const POLL_MS = 60_000;

function when(iso: string): string {
  const date = new Date(iso);
  const minutes = Math.round((Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} h ago`;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function NotificationBell() {
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const result = await apiGet<{ items: NotificationRow[]; unread: number }>("/api/notifications");
      setItems(result.items);
      setUnread(result.unread);
    } catch {
      // A signed-out or offline session simply keeps the last known state.
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function markAll() {
    setBusy(true);
    try {
      const result = await apiSend<{ unread: number }>("/api/notifications", "POST", {});
      setUnread(result.unread);
      setItems((rows) => rows.map((row) => (row.readAt ? row : { ...row, readAt: new Date().toISOString() })));
    } catch {
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function markOne(id: string) {
    const target = items.find((row) => row.id === id);
    if (target && !target.readAt) {
      setUnread((value) => Math.max(0, value - 1));
      setItems((rows) => rows.map((row) => (row.id === id ? { ...row, readAt: new Date().toISOString() } : row)));
    }
    try {
      const result = await apiSend<{ unread: number }>("/api/notifications", "POST", { id });
      setUnread(result.unread);
    } catch {
      await load();
    }
  }

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        className="relative inline-flex size-10 items-center justify-center rounded-full text-ink-700 hover:bg-mist"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen((value) => !value);
          if (!open) void load();
        }}
      >
        <Bell className="size-5" strokeWidth={1.75} aria-hidden />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-red px-1 text-[10px] font-semibold leading-4 text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-white shadow-soft"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold text-ink">Notifications</p>
            {unread > 0 && (
              <button type="button" className="text-xs font-medium text-red disabled:opacity-60" onClick={markAll} disabled={busy}>
                Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-80 divide-y divide-line overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-6 text-sm text-ink-500">Nothing yet.</li>}
            {items.map((item) => (
              <li key={item.id} className={item.readAt ? "bg-white" : "bg-mist/50"}>
                {item.href ? (
                  <Link
                    href={item.href}
                    className="block px-4 py-3 hover:bg-mist/70"
                    onClick={() => {
                      setOpen(false);
                      if (!item.readAt) void markOne(item.id);
                    }}
                  >
                    <NotificationBody item={item} />
                  </Link>
                ) : (
                  <div className="px-4 py-3">
                    <NotificationBody item={item} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function NotificationBody({ item }: { item: NotificationRow }) {
  return (
    <>
      <p className="flex items-baseline justify-between gap-3 text-sm font-medium text-ink">
        <span className="min-w-0">{item.title}</span>
        <span className="shrink-0 text-xs font-normal text-muted">{when(item.createdAt)}</span>
      </p>
      {item.body && <p className="mt-1 text-xs leading-5 text-ink-500">{item.body}</p>}
    </>
  );
}
