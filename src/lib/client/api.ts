// Browser-side API client. JSON only, same-origin cookies, REST contract errors.
import { ApiFetchError, apiErrorFromResponse, errorMessage, networkError, toApiError } from "./api-error";

/** Allowed types for query-string values; `null`, `undefined` and `""` are dropped. */
export type QueryValue = string | number | boolean | null | undefined;

/** Envelope of list endpoints: `{ data, total, page, pageSize }`. */
export interface ApiList<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Default headers that mark the call as a same-origin XHR (lets mutations pass the origin check). */
const BASE_HEADERS: Record<string, string> = {
  accept: "application/json",
  "x-requested-with": "zirah",
};

export interface ApiFetchOptions extends Omit<RequestInit, "body"> {
  /** JSON body (object) or `FormData` for uploads. */
  body?: unknown;
  /** Appended to the path; empty values are dropped. */
  query?: Record<string, QueryValue>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** `"/a"` + `{ b: 1, c: "", d: null }` → `"/a?b=1"`. */
export function withQuery(path: string, query?: Record<string, QueryValue>): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === "") continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}${path.includes("?") ? "&" : "?"}${qs}` : path;
}

/** True for the list envelope returned by list endpoints. */
export function isApiList(value: unknown): value is ApiList<unknown> {
  return isRecord(value) && Array.isArray(value.data) && "total" in value;
}

/**
 * Rows of a list response, whatever envelope the endpoint used:
 * `{"data":[…],"total":…}`, a bare `{"data":[…]}` or a bare array.
 */
export function rowsOf<T>(body: unknown): T[] {
  if (Array.isArray(body)) return body as T[];
  if (isRecord(body) && Array.isArray(body.data)) return body.data as T[];
  return [];
}

/**
 * Removes the `{ data }` envelope. Bodies that are the entity themselves
 * (`{ user }`, `{ attempt }`, `{ ok: true }`) are returned unchanged.
 */
export function unwrapData<T>(body: unknown): T {
  if (isRecord(body) && "data" in body) {
    const keys = Object.keys(body);
    const wrapperKeys = new Set(["data", "total", "page", "pageSize"]);
    if (keys.every((key) => wrapperKeys.has(key))) return body.data as T;
  }
  return body as T;
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Parses a successful response body as-is, or throws `ApiFetchError` for a non-2xx response. */
export async function readJson<T>(response: Response): Promise<T> {
  const body = await parseBody(response);
  if (!response.ok) throw apiErrorFromResponse(response.status, body);
  return body as T;
}

/**
 * Calls the REST API and returns the JSON body unparsed by this helper
 * (`{ user }`, `{ attempt }` and `{ ok: true }` come back as sent).
 * Throws `ApiFetchError` on non-2xx responses (code, message and field details
 * come from `{ error: { code, message, details } }`).
 */
export async function apiFetch<T = unknown>(path: string, init: ApiFetchOptions = {}): Promise<T> {
  const { body, query, headers, ...rest } = init;
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(withQuery(path, query), {
      ...rest,
      method: rest.method ?? (body === undefined ? "GET" : "POST"),
      credentials: "same-origin",
      cache: "no-store",
      headers: { ...BASE_HEADERS, ...(isForm ? {} : body !== undefined ? { "content-type": "application/json" } : {}), ...(headers ?? {}) },
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
  } catch (err) {
    throw networkError(err);
  }
  return readJson<T>(response);
}

/** GET that removes the `{ data }` envelope. */
export function apiGet<T = unknown>(path: string, query?: Record<string, QueryValue>): Promise<T> {
  return apiFetch(path, { query }).then((body) => unwrapData<T>(body));
}

/** Mutation (`POST` default) with a JSON body, envelope removed. */
export function apiSend<T = unknown>(path: string, method: "POST" | "PUT" | "PATCH" | "DELETE" = "POST", body?: unknown): Promise<T> {
  return apiFetch(path, { method, body }).then((result) => unwrapData<T>(result));
}

/** Multipart upload (`POST /files`: field `file`, optional `category`). */
export function apiUpload<T = unknown>(path: string, form: FormData): Promise<T> {
  return apiFetch<T>(path, { method: "POST", body: form });
}

export { ApiFetchError, toApiError, errorMessage };
