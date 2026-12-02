// The stored status of a class session only changes when someone acts on it (a
// mentor opens or ends the room), so a class that never went live keeps saying
// "Scheduled" for ever. These helpers answer the question the person is actually
// asking — is this class past, running, or still ahead — from the clock.

export type SessionLike = {
  status?: string | null;
  startsAt?: string | Date | null;
  endsAt?: string | Date | null;
};

const DEFAULT_LENGTH_MS = 60 * 60 * 1000;

function ms(value: string | Date | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
}

/** End of the class, falling back to one hour after the start when it is missing. */
export function sessionEnd(session: SessionLike): number | null {
  const start = ms(session.startsAt);
  const end = ms(session.endsAt);
  if (end !== null) return end;
  return start === null ? null : start + DEFAULT_LENGTH_MS;
}

/**
 * Status to show for a session at `now`:
 * CANCELLED and ENDED stay as stored; otherwise LIVE while it runs, ENDED once it
 * is over, and SCHEDULED while it is still ahead.
 */
export function sessionDisplayStatus(session: SessionLike, now: number = Date.now()): string {
  const stored = session.status?.toUpperCase() ?? "";
  if (stored === "CANCELLED" || stored === "ENDED") return stored;
  const start = ms(session.startsAt);
  if (start === null) return stored;
  const end = sessionEnd(session) ?? start + DEFAULT_LENGTH_MS;
  if (now >= end) return "ENDED";
  if (now >= start) return "LIVE";
  return "SCHEDULED";
}

/** True when the class is over and can no longer be joined. */
export function isPastSession(session: SessionLike, now: number = Date.now()): boolean {
  const end = sessionEnd(session);
  return end !== null && now >= end;
}
