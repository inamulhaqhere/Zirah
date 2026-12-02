"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Video } from "lucide-react";
import { Avatar } from "@/components/ui";
import { dateAttributes, formatDateTime, personName, toDate } from "@/lib/client/format";
import { courseLabel, safeUrl, type SessionItem } from "@/lib/client/student";

/**
 * The first thing a student sees: the next class, with a live countdown.
 * The clock is read in an effect so the server and client markup stay identical.
 */
export function NextClassHero({ session, timeZone }: { session: SessionItem; timeZone: string | null }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  const start = toDate(session.startsAt);
  const end = toDate(session.endsAt);
  const join = safeUrl(session.meetingUrl);
  const live = !!start && !!end && now != null && now >= start.getTime() && now < end.getTime();
  const countdown = now == null || !start ? null : countdownLabel(now, start.getTime(), end?.getTime() ?? null);
  const canJoin = !!join && (live || (!!start && start.getTime() - (now ?? 0) < 10 * 60_000));

  return (
    <section className="relative overflow-hidden rounded-card bg-ink text-white shadow-card">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 15% 20%, #ff3b30 0, transparent 45%), radial-gradient(circle at 85% 0%, #ffffff 0, transparent 35%)",
        }}
      />
      <div className="relative flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-white/60">
            <span className={"size-1.5 rounded-full " + (live ? "animate-pulse bg-red-400" : "bg-red-500")} aria-hidden />
            {live ? "Happening now" : "Next class"}
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold leading-tight text-white sm:text-3xl">{session.title || courseLabel(session)}</h2>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/70">
            <span>{courseLabel(session)}</span>
            {session.batch?.code && <span className="rounded bg-white/10 px-1.5 py-0.5 text-xs font-semibold text-white/80">{session.batch.code}</span>}
            <span>
              <time {...dateAttributes(session.startsAt)}>{formatDateTime(session.startsAt, timeZone)}</time>
            </span>
          </p>
          {session.mentor && (
            <p className="mt-3 flex items-center gap-2 text-sm text-white/70">
              <Avatar name={personName(session.mentor)} size="sm" />
              {personName(session.mentor)}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
          {countdown && (
            <span className={"inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold " + (live ? "bg-red text-white" : "bg-white/10 text-white")}>
              <Clock className="size-4" strokeWidth={1.75} aria-hidden />
              {countdown}
            </span>
          )}
          {canJoin && join ? (
            <a
              href={join}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-control bg-white px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-white/90"
            >
              <Video className="size-4" strokeWidth={1.75} aria-hidden />
              Join class
            </a>
          ) : (
            <Link
              href="/portal/student/schedule"
              className="inline-flex items-center gap-2 rounded-control bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/20"
            >
              View schedule
              <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

function countdownLabel(now: number, startsAt: number, endsAt: number | null): string {
  if (endsAt != null && now >= endsAt) return "Finished";
  if (now >= startsAt) return "Live now";
  const minutes = Math.round((startsAt - now) / 60_000);
  if (minutes <= 1) return "Starts in a minute";
  if (minutes < 60) return `Starts in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return rest ? `Starts in ${hours}h ${rest}m` : `Starts in ${hours}h`;
  const days = Math.round(hours / 24);
  return days === 1 ? "Starts tomorrow" : `Starts in ${days} days`;
}
