// Structured application logging: one JSON line per event, so log drains and `vercel logs`
// can be filtered by field instead of parsed by eye.
//
// The app has no external error service, so this is the one place server errors are made
// visible: an unhandled failure is written as a single line carrying the event name, the
// route, a request id and the error itself.

export type LogLevel = "info" | "warn" | "error";

export type LogFields = Record<string, unknown>;

/** Field names whose values are never written to the log, whatever the caller passes. */
const SECRET_FIELD = /pass(word)?|token|secret|authorization|cookie|apikey|api_key/i;

function redact(fields: LogFields): LogFields {
  const out: LogFields = {};
  for (const [k, v] of Object.entries(fields)) {
    if (SECRET_FIELD.test(k)) {
      out[k] = "[redacted]";
    } else if (v instanceof Error) {
      out[k] = { name: v.name, message: v.message, stack: v.stack };
    } else if (typeof v === "string" || typeof v === "number" || typeof v === "boolean" || v === null) {
      out[k] = v;
    } else if (v === undefined) {
      continue;
    } else {
      try {
        out[k] = JSON.parse(JSON.stringify(v));
      } catch {
        out[k] = String(v);
      }
    }
  }
  return out;
}

export function logEvent(level: LogLevel, event: string, fields: LogFields = {}): void {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...redact(fields) });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

/** Records an unexpected server failure in one line and returns the id the caller may show. */
export function reportError(event: string, error: unknown, fields: LogFields = {}): string {
  const requestId = crypto.randomUUID().slice(0, 8);
  logEvent("error", event, {
    requestId,
    ...fields,
    error: error instanceof Error ? error : new Error(String(error)),
  });
  return requestId;
}
