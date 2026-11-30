"use client";

// Small submit hook for forms that write through the REST API.
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ApiFetchError, toApiError } from "./api-error";

export type SubmitStatus = "idle" | "pending" | "success" | "error";

export interface SubmitState<T> {
  status: SubmitStatus;
  /** Response body of the last successful submit. */
  data: T | null;
  /** Error of the last failed submit (field problems in `error.fieldErrors`). */
  error: ApiFetchError | null;
}

export interface UseSubmitOptions<T> {
  /** Runs after a successful submit. Returning a promise keeps the button busy until it settles. */
  onSuccess?: (data: T) => void | Promise<void>;
  /** Runs after a failed submit. */
  onError?: (error: ApiFetchError) => void;
  /** Redirect to `/login?next=` when the session has expired (default true). */
  redirectOnUnauthorized?: boolean;
}

/**
 * Holds the state of one API write: `pending` while in flight, `error` with
 * field-level problems, `data` on success. The action is always the latest one,
 * so inline functions can be passed without re-creating the submit function.
 */
export function useSubmit<T>(action: () => Promise<T>, options: UseSubmitOptions<T> = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<SubmitState<T>>({ status: "idle", data: null, error: null });

  const latest = useRef({ action, options, pathname });
  useEffect(() => {
    latest.current = { action, options, pathname };
  });

  const submit = useCallback(async (): Promise<SubmitState<T>> => {
    const { action: run, options: opts, pathname: path } = latest.current;
    setState({ status: "pending", data: null, error: null });
    try {
      const data = await run();
      setState({ status: "success", data, error: null });
      await opts.onSuccess?.(data);
      return { status: "success", data, error: null };
    } catch (err) {
      const error = toApiError(err);
      if (error.status === 401 && opts.redirectOnUnauthorized !== false) {
        router.replace(`/login?next=${encodeURIComponent(path)}`);
        return { status: "error", data: null, error };
      }
      setState({ status: "error", data: null, error });
      opts.onError?.(error);
      return { status: "error", data: null, error };
    }
  }, [router]);

  /** Back to the idle state (also clears a success message). */
  const reset = useCallback(() => setState({ status: "idle", data: null, error: null }), []);

  return { ...state, pending: state.status === "pending", submit, reset };
}
