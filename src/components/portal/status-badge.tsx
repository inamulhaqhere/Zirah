import type { ReactNode } from "react";
import { Badge, type BadgeVariant } from "@/components/ui";
import { labelize } from "@/lib/client/format";

// Status values of the API, grouped by the colour they get in the UI.
const TONES: Record<BadgeVariant, readonly string[]> = {
  green: ["ACTIVE", "APPROVED", "AVAILABLE", "COMPLETED", "GRADED", "PASSED", "PAID", "PRESENT", "PUBLISHED", "RESOLVED", "ACCEPTED", "VERIFIED", "RECORDED", "ENROLLED", "LIVE", "ISSUED", "CONFIRMED"],
  amber: ["PENDING", "PAYMENT_PENDING", "PENDING_APPROVAL", "PENDING_REVIEW", "IN_PROGRESS", "LATE", "PARTIAL", "RETURNED", "DRAFT", "AWAITING_PAYMENT", "MEDIUM", "NOT_REQUIRED", "EXCUSED"],
  red: ["ABSENT", "BLOCKED", "CANCELLED", "DEACTIVATED", "EXPIRED", "FAILED", "LOCKED", "MISSED", "OVERDUE", "REJECTED", "REVOKED", "SUSPENDED", "WITHDRAWN", "HIGH", "CRITICAL"],
  blue: ["SCHEDULED", "SUBMITTED", "ARCHIVED", "REFUNDED"],
  neutral: [],
};

const TONE_BY_STATUS = new Map<string, BadgeVariant>();
for (const [tone, values] of Object.entries(TONES)) {
  for (const value of values) TONE_BY_STATUS.set(value, tone as BadgeVariant);
}

/** Colour of a status badge for an API enum value (unknown values are neutral). */
export function statusTone(status: string | null | undefined): BadgeVariant {
  return (status && TONE_BY_STATUS.get(status.toUpperCase())) || "neutral";
}

export interface StatusBadgeProps {
  status: string | null | undefined;
  /** Label; defaults to the humanised status (`PAYMENT_PENDING` → `Payment pending`). */
  children?: ReactNode;
  size?: "sm" | "md";
  className?: string;
}

/** Pill for an API status value, coloured by its meaning. */
export function StatusBadge({ status, children, size = "md", className }: StatusBadgeProps) {
  return (
    <Badge variant={statusTone(status)} glyph size={size} className={className}>
      {children ?? (status ? labelize(status) : "Unknown")}
    </Badge>
  );
}
