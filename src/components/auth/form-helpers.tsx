"use client";

import type { ReactNode } from "react";
import { FormMessage } from "@/components/ui";
import type { ApiFetchError } from "@/lib/client/api-error";

/**
 * Error banner under a form. Field problems (422) are shown next to their field,
 * so the banner only repeats the general message when there is one.
 */
export function FormError({ error }: { error: ApiFetchError | null }) {
  if (!error) return null;
  const fieldKeys = Object.keys(error.fieldErrors).filter((key) => key !== "general");
  const message = error.fieldErrors.general ?? error.message;
  if (error.status === 422 && fieldKeys.length > 0 && !error.fieldErrors.general) return null;
  return <FormMessage type="error">{message}</FormMessage>;
}

/** Extra guidance for the less common auth failures. */
export function authHint(error: ApiFetchError | null): ReactNode {
  if (!error) return null;
  if (error.status === 423 || error.code === "account_locked") {
    return "For your security, sign-in is paused on this account for a while. Wait for the lock to expire or reset your password.";
  }
  if (error.code === "account_inactive") return "If you think this is a mistake, contact an administrator.";
  if (error.status === 429) return "Waiting a few minutes usually clears this.";
  return null;
}

/** Validation problems by field: client-side first, server problems win. */
export function mergedErrors(client: Record<string, string | undefined>, error: ApiFetchError | null): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const [key, value] of Object.entries(client)) if (value) merged[key] = value;
  if (error) for (const [key, value] of Object.entries(error.fieldErrors)) if (key !== "general") merged[key] = value;
  return merged;
}
