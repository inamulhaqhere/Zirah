// Display formatting. Dates are formatted in an explicit time zone (the signed-in
// user's) with Intl, so server and browser render identical text.
import { getInitials } from "@/components/ui/avatar";

export type DateInput = string | number | Date | null | undefined;
export type NumberInput = number | string | null | undefined;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const validZones = new Map<string, string>();

/** Returns the zone when the runtime knows it, otherwise "UTC" (an unknown zone would throw in Intl). */
function zone(timeZone: string | null | undefined): string {
  if (!timeZone) return "UTC";
  const known = validZones.get(timeZone);
  if (known) return known;
  let ok = false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    ok = true;
  } catch {
    ok = false;
  }
  const result = ok ? timeZone : "UTC";
  validZones.set(timeZone, result);
  return result;
}

/** Parses an API date value (ISO string, timestamp or Date). Date-only strings are read as UTC. */
export function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === "") return null;
  let date: Date;
  if (value instanceof Date) date = value;
  else if (typeof value === "number") date = new Date(value);
  else if (DATE_ONLY.test(value)) date = new Date(`${value}T00:00:00Z`);
  else date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** True when the value is a plain `YYYY-MM-DD` date (no time component). */
export function isDateOnly(value: DateInput): boolean {
  return typeof value === "string" && DATE_ONLY.test(value);
}

type Pattern = "date" | "datetime" | "time" | "weekday" | "day" | "month";

const OPTIONS: Record<Pattern, Intl.DateTimeFormatOptions> = {
  date: { month: "short", day: "numeric", year: "numeric" },
  datetime: { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" },
  time: { hour: "numeric", minute: "2-digit" },
  weekday: { weekday: "long" },
  day: { weekday: "short", month: "short", day: "numeric" },
  month: { month: "long", year: "numeric" },
};

// One formatter per (pattern, zone): building Intl formatters is expensive.
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(pattern: Pattern, timeZone: string): Intl.DateTimeFormat {
  const key = `${pattern}|${timeZone}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { ...OPTIONS[pattern], timeZone });
    formatters.set(key, f);
  }
  return f;
}

function fmt(value: DateInput, pattern: Pattern, timeZone?: string | null): string {
  const date = toDate(value);
  if (!date) return "—";
  // A calendar date has no time component: keep it on the same day in every zone.
  const tz = isDateOnly(value) ? "UTC" : zone(timeZone);
  return formatter(pattern, tz).format(date);
}

/** `Mar 5, 2026` */
export const formatDate = (value: DateInput, timeZone?: string | null) => fmt(value, "date", timeZone);
/** `Mar 5, 2026, 2:30 PM` */
export const formatDateTime = (value: DateInput, timeZone?: string | null) => fmt(value, "datetime", timeZone);
/** `2:30 PM` */
export const formatTime = (value: DateInput, timeZone?: string | null) => fmt(value, "time", timeZone);
/** `Thursday` */
export const formatWeekday = (value: DateInput, timeZone?: string | null) => fmt(value, "weekday", timeZone);
/** `Thu, Mar 5` */
export const formatDay = (value: DateInput, timeZone?: string | null) => fmt(value, "day", timeZone);
/** `March 2026` */
export const formatMonthYear = (value: DateInput, timeZone?: string | null) => fmt(value, "month", timeZone);

/** Grouping key for one month in the user's zone: `2026-03`. */
export function monthKey(value: DateInput, timeZone?: string | null): string {
  const date = toDate(value);
  if (!date) return "";
  const parts = formatter("month", zone(timeZone)).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const month = String(MONTHS.indexOf(get("month")) + 1).padStart(2, "0");
  return `${get("year")}-${month}`;
}

/** Numeric year/month/day parts for a calendar key; months stay 2-digit, never a name. */
const numericDayFormatters = new Map<string, Intl.DateTimeFormat>();

function numericDayFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = numericDayFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "2-digit", day: "2-digit", timeZone });
    numericDayFormatters.set(timeZone, f);
  }
  return f;
}

/** Grouping key for one day in the user's zone: `2026-03-05`. */
export function dayKey(value: DateInput, timeZone?: string | null): string {
  const date = toDate(value);
  if (!date) return "";
  const parts = numericDayFormatter(isDateOnly(value) ? "UTC" : zone(timeZone)).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year").padStart(4, "0")}-${get("month").padStart(2, "0")}-${get("day").padStart(2, "0")}`;
}

/** ISO instant for `<time dateTime>` attributes. */
export function isoDate(value: DateInput): string | undefined {
  const date = toDate(value);
  return date ? date.toISOString() : undefined;
}

/** `2:30 PM – 4:00 PM`, or just the start when there is no end. */
export function formatTimeRange(start: DateInput, end: DateInput, timeZone?: string | null): string {
  const from = formatTime(start, timeZone);
  return toDate(end) ? `${from} – ${formatTime(end, timeZone)}` : from;
}

/** Whole minutes from `start` to `end` (0 when either value is missing). */
export function minutesBetween(start: DateInput, end: DateInput): number {
  const a = toDate(start);
  const b = toDate(end);
  return a && b ? Math.max(0, Math.round((b.getTime() - a.getTime()) / 60000)) : 0;
}

/** `85 min` → `1 h 25 min`. */
export function formatMinutes(minutes: NumberInput): string {
  const total = num(minutes, 0);
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Decimal values arrive as strings ("12.50"); anything non-numeric falls back. */
export function num(value: NumberInput, fallback = 0): number {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

/** `1,250` */
export function formatNumber(value: NumberInput, fallback = 0): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(num(value, fallback));
}

/** `Rs 25,000` (PKR) / `$120` (USD). */
export function formatMoney(amount: NumberInput, currency = "PKR"): string {
  const n = num(amount, 0);
  const code = (currency || "PKR").toUpperCase();
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${code} ${formatNumber(n)}`;
  }
}

/** Ratio `0–1` → `85%`. Values above 1 are treated as already in percent. */
export function formatPercent(ratio: NumberInput, digits = 0): string {
  let n = num(ratio, 0);
  if (n > 1) n = n / 100;
  return `${(n * 100).toFixed(digits)}%`;
}

/** `17 / 20` */
export function formatScore(score: NumberInput, max?: NumberInput): string {
  const s = num(score, 0);
  const m = num(max, 0);
  return m > 0 ? `${formatNumber(s)} / ${formatNumber(m)}` : formatNumber(s);
}

/** Score as a percentage of the maximum, or null when it cannot be computed. */
export function scorePct(score: NumberInput, max?: NumberInput): number | null {
  const s = num(score, NaN);
  const m = num(max, NaN);
  return Number.isFinite(s) && Number.isFinite(m) && m > 0 ? Math.max(0, Math.min(100, (s / m) * 100)) : null;
}

/** `PAYMENT_PENDING` → `Payment pending`. */
export function labelize(value: string | null | undefined): string {
  if (!value) return "";
  const special: Record<string, string> = {
    MCQ: "MCQ",
    TRUE_FALSE: "True / false",
    SHORT: "Short answer",
    AUTO_CALCULATED: "Auto-calculated",
    CROSS_DIVISION: "Cross-division",
    ZIRAH_CLASSROOM: "Zirah classroom",
    MANUAL_LINK: "Manual link",
    SUPER_ADMIN: "Super Administrator",
    ACADEMIC_MANAGER: "Academic Manager",
  };
  if (special[value]) return special[value];
  return value
    .toLowerCase()
    .split(/[_\s-]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** `2.4 MB` */
export function formatBytes(bytes: NumberInput): string {
  const n = num(bytes, 0);
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB"];
  let value = n / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`;
}

/** "Aisha Khan" → "AK". */
export const initials = (name: string | null | undefined): string => getInitials(name ?? "");

/** "Aisha Khan" from separate name parts; falls back to "Unnamed". */
export function personName(person: { firstName?: string | null; lastName?: string | null } | null | undefined): string {
  const name = [person?.firstName, person?.lastName]
    .filter((part) => typeof part === "string" && part.trim())
    .join(" ")
    .trim();
  return name || "Unnamed";
}

/** `<time>` attributes: the machine-readable ISO value for assistive technology. */
export function dateAttributes(value: DateInput): { dateTime: string } | Record<string, never> {
  const iso = isoDate(value);
  return iso ? { dateTime: iso } : {};
}

export interface DueState {
  label: string;
  /** `overdue` for a missed deadline, `soon` within two days, `later` otherwise. */
  tone: "overdue" | "soon" | "later";
}

/**
 * How long is left before a deadline, in words. Inside the last few hours it
 * counts hours, so "Due in 3h" exists instead of a vague "today".
 */
export function dueState(value: DateInput, now: Date = new Date()): DueState | null {
  const date = toDate(value);
  if (!date) return null;
  const diff = date.getTime() - now.getTime();
  if (diff < 0) return { label: `Overdue by ${Math.ceil(-diff / 86_400_000)}d`, tone: "overdue" };
  if (diff < 6 * 3_600_000) return { label: `Due in ${Math.max(1, Math.round(diff / 3_600_000))}h`, tone: "soon" };
  if (diff < 86_400_000) return { label: "Due today", tone: "soon" };
  if (diff < 2 * 86_400_000) return { label: "Due tomorrow", tone: "soon" };
  const days = Math.ceil(diff / 86_400_000);
  return { label: `Due in ${days}d`, tone: days <= 3 ? "soon" : "later" };
}

const COMMON_TIMEZONES = [
  "Asia/Karachi",
  "Asia/Dubai",
  "Asia/Riyadh",
  "Asia/Kolkata",
  "Asia/Dhaka",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Shanghai",
  "Asia/Jakarta",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Europe/Moscow",
  "Africa/Cairo",
  "Africa/Lagos",
  "Africa/Johannesburg",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Sao_Paulo",
  "Australia/Sydney",
  "Pacific/Auckland",
  "UTC",
];

/** A stable list of common zones; the user's own zone is always included. */
export function timezoneOptions(current?: string | null): string[] {
  const list = [...COMMON_TIMEZONES];
  if (current && !list.includes(current)) list.unshift(current);
  return list;
}
