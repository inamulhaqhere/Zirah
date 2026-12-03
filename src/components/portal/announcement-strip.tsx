"use client";

// Announcement strip inside the portals: real content, dismissible per browser.
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Info, Megaphone, TriangleAlert, X } from "lucide-react";
import type { AnnouncementRow } from "@/lib/services/announcements";
import { cn } from "@/components/ui/cn";

const TONES: Record<string, { wrap: string; icon: typeof Info }> = {
  INFO: { wrap: "border-blue-200 bg-blue-50 text-blue-950", icon: Info },
  SUCCESS: { wrap: "border-emerald-200 bg-emerald-50 text-emerald-950", icon: CheckCircle2 },
  WARNING: { wrap: "border-amber-300 bg-amber-50 text-amber-950", icon: TriangleAlert },
  CRITICAL: { wrap: "border-red-300 bg-red-50 text-red-950", icon: Megaphone },
};

const KEY = "zirah-portal-notices";

export function AnnouncementStrip({ items }: { items: AnnouncementRow[] }) {
  const [hidden, setHidden] = useState<string[]>([]);

  useEffect(() => {
    try {
      setHidden(JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]);
    } catch {
      setHidden([]);
    }
  }, []);

  const visible = items.filter((i) => !hidden.includes(i.id)).slice(0, 3);
  if (visible.length === 0) return null;

  const dismiss = (id: string) => {
    const next = [...hidden, id];
    setHidden(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <div className="mb-6 flex flex-col gap-2 print:hidden" role="region" aria-label="Announcements">
      {visible.map((item) => {
        const tone = TONES[item.tone] ?? TONES.INFO;
        const Icon = tone.icon;
        return (
          <div key={item.id} className={cn("flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-sm", tone.wrap)}>
            <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {item.title}
                {item.pinned ? <span className="ml-2 rounded bg-white/70 px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase">pinned</span> : null}
              </p>
              <p className="mt-0.5 leading-relaxed text-current/85">{item.body}</p>
            </div>
            {item.href ? (
              <Link href={item.href} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold underline underline-offset-2">
                Open <ArrowRight className="size-3" aria-hidden />
              </Link>
            ) : null}
            <button type="button" onClick={() => dismiss(item.id)} aria-label={`Dismiss: ${item.title}`} className="shrink-0 rounded p-1 opacity-60 hover:bg-black/5 hover:opacity-100">
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        );
      })}
    </div>
  );
}
