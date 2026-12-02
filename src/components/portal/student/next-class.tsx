"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Video } from "lucide-react";
import { Avatar } from "@/components/ui";
import { dateAttributes, formatDateTime, personName, toDate } from "@/lib/client/format";
import { courseLabel, safeUrl, type SessionItem } from "@/lib/client/student";

/**
 * The one hero surface of the student desk: the next class, with a live
 * countdown. The clock is read in an effect so server and client markup agree.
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
    <section className="desk-hero relative overflow-hidden p-6 sm:p-8">
      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            {live ? (
              <>
                <span className="size-1.5 animate-pulse rounded-full bg-red" aria-hidden />
                <span className="text-red-700">Happening now</span>
              </>
            ) : (
              "Next class"
            )}
          </p>

          <h2 className="mt-2.5 max-w-xl font-display text-[26px] leading-[1.15] tracking-[-0.015em] text-ink sm:text-[32px]">
            {session.title || courseLabel(session)}
          </h2>

          <p className="mt-2 text-sm text-muted">
            <span className="font-medium text-ink-700">{courseLabel(session)}</span>
            {session.batch?.code && <span> · {session.batch.code}</span>}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            <p className="desk-figure text-[15px] text-ink">
              <time {...dateAttributes(session.startsAt)}>{formatDateTime(session.startsAt, timeZone)}</time>
            </p>
            {session.mentor && (
              <p className="flex items-center gap-2 text-sm text-ink-700">
                <Avatar name={personName(session.mentor)} size="sm" />
                <span>
                  with <span className="font-medium text-ink">{personName(session.mentor)}</span>
                </span>
              </p>
            )}
            {countdown && (
              <p className="inline-flex items-center gap-1.5 text-sm text-ink-700">
                <Clock className="size-4 text-muted" strokeWidth={1.75} aria-hidden />
                <span aria-live="off">{countdown}</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {canJoin && join ? (
            <a
              href={join}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-control bg-accent px-5 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Video className="size-4" strokeWidth={1.75} aria-hidden />
              Join class
            </a>
          ) : null}
          <Link
            href="/portal/student/schedule"
            className="inline-flex h-11 items-center gap-2 rounded-control border border-line px-4 text-sm font-semibold text-ink transition-colors hover:bg-white/70"
          >
            Full schedule
            <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
          </Link>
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
