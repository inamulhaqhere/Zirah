"use client";

import type { HTMLAttributes, ReactNode } from "react";
import { CircleCheck, CircleExclamationPoint, Info, OctagonExclamationPoint, X } from "lucide-react";
import { cn } from "./cn";

export type AlertVariant = "info" | "success" | "warning" | "danger";

const VARIANTS: Record<
  AlertVariant,
  { box: string; icon: string; title: string; defaultRole: "status" | "alert"; Icon: typeof Info }
> = {
  info: {
    box: "border-info-200 bg-info-50",
    icon: "text-info-700",
    title: "text-ink",
    defaultRole: "status",
    Icon: Info,
  },
  success: {
    box: "border-success-200 bg-success-50",
    icon: "text-success-700",
    title: "text-ink",
    defaultRole: "status",
    Icon: CircleCheck,
  },
  warning: {
    box: "border-warning-200 bg-warning-50",
    icon: "text-warning-700",
    title: "text-ink",
    defaultRole: "alert",
    Icon: CircleExclamationPoint,
  },
  danger: {
    box: "border-red-200 bg-red-50",
    icon: "text-red-700",
    title: "text-ink",
    defaultRole: "alert",
    Icon: OctagonExclamationPoint,
  },
};

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  variant?: AlertVariant;
  /** Bold first line. */
  title?: ReactNode;
  /** Body copy. */
  children?: ReactNode;
  /** Shows a dismiss button (icon-only, labelled). */
  onDismiss?: () => void;
  dismissLabel?: string;
  /**
   * `status` announces politely, `alert` interrupts.
   * Defaults to `status` for info/success and `alert` for warning/danger.
   */
  role?: "status" | "alert";
}

export function Alert({
  variant = "info",
  title,
  children,
  onDismiss,
  dismissLabel = "Dismiss message",
  role,
  className,
  ...props
}: AlertProps) {
  const { box, icon, title: titleClass, defaultRole, Icon } = VARIANTS[variant];

  return (
    <div
      role={role ?? defaultRole}
      className={cn("flex w-full items-start gap-3 rounded-card border p-4", box, className)}
      {...props}
    >
      <Icon className={cn("mt-0.5 size-5 shrink-0", icon)} strokeWidth={1.75} aria-hidden />
      <div className="min-w-0 flex-1 text-sm">
        {title && <p className={cn("font-semibold", titleClass)}>{title}</p>}
        {children && <div className={cn("text-ink-700", title ? "mt-0.5" : null)}>{children}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="-m-1 rounded-full p-1 text-muted transition-colors hover:bg-ink/5 hover:text-ink"
        >
          <X className="size-4" strokeWidth={1.75} aria-hidden />
          <span className="sr-only">{dismissLabel}</span>
        </button>
      )}
    </div>
  );
}

