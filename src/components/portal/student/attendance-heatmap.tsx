import { dateAttributes, dayKey, formatDay, toDate } from "@/lib/client/format";

export interface HeatmapRow {
  status?: string | null;
  startsAt?: string | Date | null;
  session?: { startsAt?: string | Date | null; title?: string | null } | null;
}

const TONE: Record<string, string> = {
  PRESENT: "bg-emerald-500",
  LATE: "bg-amber-400",
  PARTIAL: "bg-amber-300",
  ABSENT: "bg-red-300",
  EXCUSED: "bg-sky-200",
};

const LABEL: Record<string, string> = {
  PRESENT: "Present",
  LATE: "Late",
  PARTIAL: "Partially present",
  ABSENT: "Absent",
  EXCUSED: "Excused",
};

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Twelve weeks of classes as a GitHub-style grid: one square per class, coloured by outcome. */
export function AttendanceHeatmap({ rows, weeks = 12, timeZone }: { rows: HeatmapRow[]; weeks?: number; timeZone?: string | null }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Columns are weeks ending today; the grid runs left (oldest) to right (this week).
  const start = new Date(today);
  start.setDate(start.getDate() - weeks * 7 + 1);
  // `today` is midnight, so a class later today must still count.
  const endOfToday = new Date(today);
  endOfToday.setDate(endOfToday.getDate() + 1);

  const byDay = new Map<string, HeatmapRow[]>();
  for (const row of rows) {
    const date = toDate(row.session?.startsAt ?? row.startsAt);
    if (!date || date < start || date >= endOfToday) continue;
    const key = dayKey(date, timeZone);
    const bucket = byDay.get(key);
    if (bucket) bucket.push(row);
    else byDay.set(key, [row]);
  }

  if (byDay.size === 0) return null;

  const columns = Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = new Date(start);
      date.setDate(date.getDate() + week * 7 + day);
      return { date, key: dayKey(date, timeZone) };
    }),
  );

  const counts: Record<string, number> = {};
  for (const bucket of byDay.values()) for (const row of bucket) counts[row.status ?? "ABSENT"] = (counts[row.status ?? "ABSENT"] ?? 0) + 1;
  const marked = Object.values(counts).reduce((sum, value) => sum + value, 0);
  const presentRate = marked > 0 ? Math.round(((counts.PRESENT ?? 0) + (counts.LATE ?? 0)) / marked * 100) : null;

  const monthLabels = columns.map((week, index) => {
    const month = week[0].date.getMonth();
    const previous = index === 0 ? -1 : columns[index - 1][0].date.getMonth();
    return month !== previous ? MONTH[month] : "";
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <div aria-hidden className="mb-1 grid grid-cols-12 gap-1 text-[10px] leading-none text-muted">
          {monthLabels.map((label, index) => (
            <span key={index} className="truncate">{label}</span>
          ))}
        </div>
        <div
          role="group"
          aria-label={`Attendance for the last ${weeks} weeks${presentRate === null ? "" : `, ${presentRate}% present`}: ${Object.entries(counts).map(([status, n]) => `${n} ${LABEL[status] ?? status}`).join(", ")}`}
          className="grid max-w-md grid-cols-12 gap-1"
        >
          {columns.map((week, index) => (
            <div key={index} className="flex flex-col gap-1">
              {week.map((cell) => {
                const bucket = byDay.get(cell.key);
                const status = bucket?.[0]?.status ?? null;
                const tone = status ? TONE[status] ?? "bg-ink/20" : "bg-ink/[0.06]";
                const title = bucket
                  ? `${formatDay(cell.date, timeZone)} · ${bucket.map((row) => LABEL[row.status ?? "ABSENT"] ?? row.status).join(", ")}`
                  : formatDay(cell.date, timeZone);
                return (
                  <span
                    key={cell.key}
                    title={title}
                    aria-label={title}
                    tabIndex={bucket ? 0 : undefined}
                    className={`aspect-square w-full rounded-[3px] ${tone} ${bucket ? "ring-offset-1 transition-shadow hover:ring-2 hover:ring-accent/40 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none" : ""}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
        {Object.entries(LABEL).map(([status, label]) => (
          <li key={status} className="flex items-center gap-1.5">
            <span className={`size-2.5 rounded-[3px] ${TONE[status]}`} aria-hidden />
            {label}
            {counts[status] ? <span className="font-semibold text-ink">{counts[status]}</span> : null}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-ink/[0.06]" aria-hidden />
          No class
        </li>
      </ul>
      <p className="text-xs text-muted">
        {presentRate === null ? null : <span className="font-semibold text-ink">{presentRate}% present</span>}
        {presentRate === null ? null : " · "}
        Last {weeks} weeks · <time {...dateAttributes(start.toISOString())}>{formatDay(start.toISOString(), timeZone)}</time> to today
      </p>
    </div>
  );
}
