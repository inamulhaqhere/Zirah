import { dayKey, dateAttributes, formatTime } from "@/lib/client/format";
import { courseLabel, type SessionItem } from "@/lib/client/student";
import { weekKeys } from "@/lib/client/student-chrome";
import { cn } from "@/components/ui/cn";

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });
const DAY_OF_MONTH = new Intl.DateTimeFormat("en-US", { day: "numeric", timeZone: "UTC" });

/** Label helpers read the plain week key, so the day never drifts across zones. */
function labelFor(key: string, pattern: "weekday" | "day"): string {
  const date = new Date(`${key}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  return (pattern === "weekday" ? WEEKDAY : DAY_OF_MONTH).format(date);
}

/**
 * The week as it actually runs: seven columns, today marked, empty days kept
 * visible so a quiet week reads as quiet rather than broken.
 */
export function WeekBoard({
  sessions,
  timeZone,
  now,
}: {
  sessions: SessionItem[];
  timeZone: string | null;
  now: string;
}) {
  const today = dayKey(now, timeZone);
  const keys = weekKeys(new Date(now), timeZone);
  const byDay = new Map<string, SessionItem[]>();
  for (const session of sessions) {
    const key = dayKey(session.startsAt, timeZone);
    if (!key) continue;
    const bucket = byDay.get(key);
    if (bucket) bucket.push(session);
    else byDay.set(key, [session]);
  }

  return (
    <ol className="grid grid-cols-2 gap-x-5 gap-y-6 sm:grid-cols-4 lg:grid-cols-7 lg:gap-x-0">
      {keys.map((key) => {
        const items = byDay.get(key) ?? [];
        const isToday = key === today;
        return (
          <li key={key} className="min-w-0 lg:border-l lg:border-line lg:px-3 lg:first:border-l-0 lg:first:pl-0 lg:last:pr-0">
            <p className={cn("text-[11px] font-semibold uppercase tracking-[0.12em]", isToday ? "text-accent" : "text-muted")}>
              {labelFor(key, "weekday")}
              {isToday && <span className="sr-only"> (today)</span>}
            </p>
            <p className={cn("desk-figure mt-1 text-xl leading-none", isToday ? "text-accent" : "text-ink")}>{labelFor(key, "day")}</p>
            {items.length === 0 ? (
              <p className="mt-2.5 text-xs text-muted">No class</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5">
                {items.map((session, index) => (
                  <li key={session.id ?? index} className="flex items-start gap-1.5">
                    <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent" aria-hidden />
                    <span className="min-w-0">
                      <span className="desk-figure block text-xs leading-tight text-ink">
                        <time {...dateAttributes(session.startsAt)}>{formatTime(session.startsAt, timeZone)}</time>
                      </span>
                      <span
                        className="line-clamp-2 block text-[11px] leading-tight text-muted"
                        title={session.title || courseLabel(session)}
                      >
                        {session.title || courseLabel(session)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
