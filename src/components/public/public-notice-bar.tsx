"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Info, Megaphone, TriangleAlert, X } from "lucide-react";
import type { AnnouncementRow } from "@/lib/services/announcements";
import { cn } from "@/components/ui/cn";

const toneStyles: Record<string, string> = {
  INFO: "bg-ink text-white",
  SUCCESS: "bg-emerald-700 text-white",
  WARNING: "bg-amber-400 text-amber-950",
  CRITICAL: "bg-red-700 text-white",
};

const storageKey = (id: string) => `zirah-notice-${id}`;

/** Public announcement strip: one line per notice, dismissible for the session. */
export function PublicNoticeBar({ notices }: { notices: AnnouncementRow[] }) {
  const [hidden, setHidden] = useState<string[]>([]);

  useEffect(() => {
    try {
      setHidden(notices.map((n) => n.id).filter((id) => localStorage.getItem(storageKey(id)) === "1"));
    } catch {
      // Storage can be unavailable in private mode; the bar then simply always shows.
    }
  }, [notices]);

  const visible = notices.filter((n) => !hidden.includes(n.id));
  if (visible.length === 0) return null;

  const dismiss = (id: string) => {
    setHidden((prev) => [...prev, id]);
    try {
      localStorage.setItem(storageKey(id), "1");
    } catch {
      // ignore
    }
  };

  return (
    <div role="region" aria-label="Site announcements" className="divide-y divide-white/10">
      {visible.map((notice) => {
        const Icon = notice.tone === "CRITICAL" || notice.tone === "WARNING" ? TriangleAlert : notice.tone === "SUCCESS" ? Megaphone : Info;
        return (
          <div key={notice.id} className={cn("flex items-center gap-3 px-4 py-2 text-sm sm:px-6", toneStyles[notice.tone] ?? toneStyles.INFO)}>
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <p className="min-w-0 flex-1 truncate">
              <span className="font-semibold">{notice.title}</span>
              <span className="ml-2 hidden text-current/80 sm:inline">{notice.body}</span>
            </p>
            {notice.href ? (
              <Link href={notice.href} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold underline underline-offset-2">
                Read <ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => dismiss(notice.id)}
              aria-label={`Dismiss announcement: ${notice.title}`}
              className="shrink-0 rounded-full p-1 opacity-70 transition hover:bg-white/15 hover:opacity-100"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
