"use client";

// Bell in the portal header: unread count, day-grouped notifications, mark-as-read.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { apiGet, apiSend } from "@/lib/client/api";
import { cn } from "@/components/ui/cn";

export type NotificationRow = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  href: string | null;
  createdAt: string;
  readAt: string | null;
};

const POLL_MS = 60_000;

export function when(iso: string): string {
  const date = new Date(iso);
  const minutes = Math.round((Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} h ago`;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** Today, Yesterday, then calendar day — the grouping people scan by. */
export function dayBucket(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const days = Math.round((startOfToday.getTime() - startOfDate.getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return date.toLocaleDateString(undefined, { weekday: "long" });
  return date.toLocaleDateString(undefined, { day: "numeric", month: "long" });
}

export function groupByDay(items: NotificationRow[]): Array<{ day: string; items: NotificationRow[] }> {
  const groups: Array<{ day: string; items: NotificationRow[] }> = [];
  for (const item of items) {
    const day = dayBucket(item.createdAt);
    const current = groups[groups.length - 1];
    if (current && current.day === day) current.items.push(item);
    else groups.push({ day, items: [item] });
  }
  return groups;
}

export interface NotificationBellProps {
  /** Destination of the "See all" row; hidden when the portal has no page. */
  seeAllHref?: string;
}

export function NotificationBell({ seeAllHref }: NotificationBellProps) {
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

  const groups = groupByDay(items.slice(0, 6));

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        className="relative inline-flex size-11 items-center justify-center rounded-full text-ink-700 hover:bg-mist focus-visible:outline-2 focus-visible:outline-offset-2"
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
          <span
            aria-hidden
            className="absolute top-1.5 right-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-red px-1 text-[10px] font-semibold leading-4 text-white ring-2 ring-white"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {/* The count changes on its own, so it is announced politely. */}
      <p aria-live="polite" className="sr-only">
        {unread > 0 ? `${unread} unread notification${unread === 1 ? "" : "s"}` : "No unread notifications"}
      </p>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-white shadow-soft"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="text-sm font-semibold text-ink">Notifications</p>
            {unread > 0 && (
              <button
                type="button"
                className="text-xs font-medium text-red underline-offset-4 hover:underline disabled:opacity-60"
                onClick={markAll}
                disabled={busy}
              >
                {busy ? "Marking…" : "Mark all read"}
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {items.length === 0 && (
              <div className="px-4 py-8 text-center">
                <p className="text-sm font-medium text-ink">You are all caught up</p>
                <p className="mt-1 text-xs text-muted">Class reminders and payment updates land here.</p>
              </div>
            )}
            {groups.map((group) => (
              <section key={group.day} aria-label={group.day}>
                <p className="desk-section-label bg-mist/40 px-4 py-1.5">{group.day}</p>
                <ul className="divide-y divide-line">
                  {group.items.map((item) => (
                    <li key={item.id} className={item.readAt ? "bg-white" : "bg-white"}>
                      {item.href ? (
                        <Link
                          href={item.href}
                          className="flex gap-3 px-4 py-3 hover:bg-mist/70"
                          onClick={() => {
                            setOpen(false);
                            if (!item.readAt) void markOne(item.id);
                          }}
                        >
                          <UnreadDot read={Boolean(item.readAt)} />
                          <NotificationBody item={item} />
                        </Link>
                      ) : (
                        <div className="flex gap-3 px-4 py-3">
                          <UnreadDot read={Boolean(item.readAt)} />
                          <NotificationBody item={item} />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          {seeAllHref && (
            <Link
              href={seeAllHref}
              onClick={() => setOpen(false)}
              className="block border-t border-line bg-mist/30 px-4 py-2.5 text-center text-xs font-semibold text-accent hover:bg-mist"
            >
              See all notifications
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

function UnreadDot({ read }: { read: boolean }) {
  return (
    <span className="flex w-2 shrink-0 justify-center pt-1.5" aria-hidden>
      <span className={cn("size-2 rounded-full", read ? "bg-transparent" : "bg-accent")} />
    </span>
  );
}

function NotificationBody({ item }: { item: NotificationRow }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="flex items-baseline justify-between gap-3 text-sm font-medium text-ink">
        <span className={cn("min-w-0", !item.readAt && "font-semibold")}>
          {item.title}
          {!item.readAt && <span className="sr-only"> (unread)</span>}
        </span>
        <span className="shrink-0 text-xs font-normal text-muted">{when(item.createdAt)}</span>
      </p>
      {item.body && <p className="mt-1 line-clamp-2 text-xs leading-5 text-ink-500">{item.body}</p>}
    </div>
  );
}
