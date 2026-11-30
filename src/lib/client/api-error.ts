// Error thrown for every non-2xx API response and for network failures.
// Shared by the server-side (`server.ts`) and browser (`api.ts`) clients.

/** One field problem as returned in `error.details` (validation errors). */
export interface ApiFieldError {
  path?: string;
  message: string;
}

/** Fallback copy per HTTP status when the API message is missing. */
const STATUS_MESSAGES: Record<number, string> = {
  400: "That request could not be processed.",
  401: "Your session has expired. Please sign in again.",
  403: "You do not have permission to perform this action.",
  404: "We could not find what you were looking for.",
  409: "This conflicts with something that already exists.",
  422: "Check the highlighted fields and try again.",
  429: "Too many attempts. Please wait a moment and try again.",
  500: "Something went wrong on our side. Please try again.",
  503: "This feature is not available right now.",
};

const NETWORK_MESSAGE = "We could not reach the server. Check your connection and try again.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Normalises `details` (`{path,message}[]` from zod or a `{field: message}` map) into a field → message map. */
export function fieldErrorMap(details: unknown): Record<string, string> {
  const map: Record<string, string> = {};
  if (Array.isArray(details)) {
    for (const item of details) {
      if (isRecord(item) && typeof item.message === "string") {
        if (typeof item.path === "string" && item.path) map[item.path] = item.message;
        else map.general = item.message;
      } else if (typeof item === "string") map.general = item;
    }
  } else if (isRecord(details)) {
    for (const [key, value] of Object.entries(details)) {
      if (typeof value === "string") map[key] = value;
      else if (isRecord(value) && typeof value.message === "string") map[key] = value.message;
    }
  }
  return map;
}

/** Builds the message shown for a weak-password rejection: the API reason plus each missing rule. */
export function passwordProblemMessage(details: unknown): string {
  const map = fieldErrorMap(details);
  const rules = Object.entries(map)
    .filter(([key]) => key !== "general")
    .map(([, message]) => message);
  return rules.length ? `${map.general ?? "Choose a stronger password."} ${rules.join(" ")}` : map.general ?? "Choose a stronger password.";
}

export class ApiFetchError extends Error {
  /** HTTP status; `0` when the request never completed. */
  readonly status: number;
  /** Machine-readable code from `error.code` (e.g. `account_locked`, `weak_password`). */
  readonly code: string;
  /** Raw `error.details`, when the API sent any. */
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiFetchError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** Validation problems keyed by field name (`general` when the API gave no path). */
  get fieldErrors(): Record<string, string> {
    return fieldErrorMap(this.details);
  }
}

/** Creates the error for a failed response from the parsed (or unparsable) body. */
export function apiErrorFromResponse(status: number, body: unknown): ApiFetchError {
  const error = isRecord(body) && isRecord(body.error) ? body.error : null;
  const rawCode = error && typeof error.code === "string" ? error.code : "";
  const rawMessage = error && typeof error.message === "string" && error.message.trim() ? error.message.trim() : "";
  const details = error && "details" in error ? error.details : undefined;
  const code = rawCode || fallbackCode(status);
  const base = rawMessage || STATUS_MESSAGES[status] || "Something went wrong. Please try again.";
  const message = code === "weak_password" && details !== undefined ? passwordProblemMessage(details) : base;
  return new ApiFetchError(status, code, message, details);
}

function fallbackCode(status: number): string {
  switch (status) {
    case 400:
      return "bad_request";
    case 401:
      return "unauthenticated";
    case 403:
      return "forbidden";
    case 404:
      return "not_found";
    case 409:
      return "conflict";
    case 422:
      return "validation_error";
    case 429:
      return "rate_limited";
    default:
      return `http_${status}`;
  }
}

/** Network failure (fetch rejected): no status, code `network_error`. */
export function networkError(cause?: unknown): ApiFetchError {
  return new ApiFetchError(0, "network_error", NETWORK_MESSAGE, cause === undefined ? undefined : { cause: String(cause) });
}

/** Converts anything thrown into an `ApiFetchError`. */
export function toApiError(err: unknown): ApiFetchError {
  if (err instanceof ApiFetchError) return err;
  if (err instanceof Error && err.name === "ApiFetchError") {
    // Same class from another bundle copy.
    const e = err as ApiFetchError;
    return new ApiFetchError(e.status, e.code, e.message, e.details);
  }
  return networkError(err);
}

/** Human-readable message for any thrown value. */
export function errorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  if (err instanceof ApiFetchError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
