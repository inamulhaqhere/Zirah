"use client";

// Full notifications inbox: unread/all filter, day groups, mark one or all read.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCheck } from "lucide-react";
import { Button, Skeleton } from "@/components/ui";
import { apiGet, apiSend } from "@/lib/client/api";
import { cn } from "@/components/ui/cn";
import { dayBucket, groupByDay, when, type NotificationRow } from "./notification-bell";

type Filter = "unread" | "all";

export function NotificationsInbox() {
  const [items, setItems] = useState<NotificationRow[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [filter, setFilter] = useState<Filter>("unread");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await apiGet<{ items: NotificationRow[]; unread: number }>("/api/notifications");
      setItems(result.items);
      setUnread(result.unread);
      setError(null);
    } catch {
      setItems([]);
      setError("Notifications could not be loaded. Check your connection and try again.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const shown = useMemo(() => {
    if (!items) return [];
    return filter === "unread" ? items.filter((row) => !row.readAt) : items;
  }, [items, filter]);

  const groups = groupByDay(shown);

  async function markAll() {
    setBusy(true);
    try {
      const result = await apiSend<{ unread: number }>("/api/notifications", "POST", {});
      setUnread(result.unread);
      setItems((rows) => (rows ?? []).map((row) => (row.readAt ? row : { ...row, readAt: new Date().toISOString() })));
    } catch {
      setError("That did not go through. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  async function markOne(id: string) {
    setItems((rows) => (rows ?? []).map((row) => (row.id === id ? { ...row, readAt: row.readAt ?? new Date().toISOString() } : row)));
    setUnread((value) => Math.max(0, value - 1));
    try {
      const result = await apiSend<{ unread: number }>("/api/notifications", "POST", { id });
      setUnread(result.unread);
    } catch {
      await load();
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Filter notifications" className="inline-flex rounded-full border border-line bg-white p-0.5">
          {(["unread", "all"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                filter === value ? "bg-ink text-white" : "text-ink-600 hover:bg-mist"
              )}
            >
              {value === "unread" ? `Unread${unread > 0 ? ` (${unread})` : ""}` : "All"}
            </button>
          ))}
        </div>
        <p aria-live="polite" className="text-sm text-muted">
          {filter === "unread"
            ? unread === 0
              ? "Nothing unread."
              : `${unread} unread`
            : `${shown.length} in total`}
        </p>
        {unread > 0 && (
          <Button size="sm" variant="secondary" leftIcon={<CheckCheck />} loading={busy} onClick={markAll} className="ml-auto">
            Mark all read
          </Button>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}

      {items === null && (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading notifications">
          <Skeleton className="h-16 rounded-card" />
          <Skeleton className="h-16 rounded-card" />
          <Skeleton className="h-16 rounded-card" />
        </div>
      )}

      {items !== null && shown.length === 0 && (
        <div className="rounded-card border border-dashed border-line bg-white px-6 py-14 text-center">
          <p className="text-base font-semibold text-ink">
            {filter === "unread" ? "No unread notifications" : "Nothing here yet"}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
            {filter === "unread"
              ? "You have read everything. Switch to All to look back at earlier updates."
              : "Class reminders, payment confirmations and mentor notes arrive here."}
          </p>
          {filter === "unread" && items.length > 0 && (
            <Button size="sm" variant="secondary" className="mt-4" onClick={() => setFilter("all")}>
              Show all notifications
            </Button>
          )}
        </div>
      )}

      {groups.map((group) => (
        <section key={group.day} aria-label={group.day} className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <h2 className="desk-section-label">{group.day}</h2>
            <hr className="desk-rule flex-1" />
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-white">
            {group.items.map((item) => {
              const body = (
                <div className="flex min-w-0 flex-1 gap-3">
                  <span className="flex w-2 shrink-0 justify-center pt-2" aria-hidden>
                    <span className={cn("size-2 rounded-full", item.readAt ? "bg-transparent" : "bg-accent")} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span className={cn("text-sm text-ink", item.readAt ? "font-medium" : "font-semibold")}>
                        {item.title}
                        {!item.readAt && <span className="sr-only"> (unread)</span>}
                      </span>
                      <span className="text-xs text-muted" title={new Date(item.createdAt).toLocaleString()}>
                        {dayBucket(item.createdAt)} · {when(item.createdAt)}
                      </span>
                    </p>
                    {item.body && <p className="mt-1 text-sm leading-6 text-ink-600">{item.body}</p>}
                  </div>
                </div>
              );
              return (
                <li key={item.id}>
                  {item.href ? (
                    <Link href={item.href} onClick={() => !item.readAt && void markOne(item.id)} className="flex gap-3 px-4 py-3.5 hover:bg-mist/60">
                      {body}
                    </Link>
                  ) : (
                    <div className="flex gap-3 px-4 py-3.5">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
