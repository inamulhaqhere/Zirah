import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Adds the subtle glass effect (use over imagery or coloured backgrounds). */
  glass?: boolean;
  /** Lifts the card on hover (for clickable cards). */
  interactive?: boolean;
  /** Shadow strength. */
  shadow?: "none" | "soft" | "card";
}

export function Card({ className, glass = false, interactive = false, shadow = "soft", ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-card border border-line bg-white text-ink transition-[box-shadow,border-color] duration-200",
        glass && "zirah-glass",
        shadow === "soft" && "shadow-soft",
        shadow === "card" && "shadow-card",
        interactive &&
          "cursor-pointer transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-ink-300 hover:shadow-card motion-reduce:transform-none",
        className
      )}
      {...props}
    />
  );
}

export interface CardHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Heading rendered as `<h3>` unless `as` says otherwise. */
  title?: ReactNode;
  /** Supporting line under the title. */
  description?: ReactNode;
  /** Heading level. */
  as?: "h2" | "h3" | "h4" | "h5";
  /** Right-aligned slot (actions, badges). */
  actions?: ReactNode;
}

export function CardHeader({ className, title, description, as: Tag = "h3", actions, children, ...props }: CardHeaderProps) {
  return (
    <div
      className={cn("flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6", className)}
      {...props}
    >
      {(title || description || children) && (
        <div className="flex min-w-0 flex-col gap-1">
          {title && <Tag className="font-sans text-base font-semibold tracking-normal text-ink">{title}</Tag>}
          {description && <p className="text-sm text-muted">{description}</p>}
          {children}
        </div>
      )}
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function CardBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 py-5 sm:px-6", className)} {...props} />;
}

export interface CardFooterProps extends HTMLAttributes<HTMLDivElement> {
  align?: "start" | "end" | "between";
}

const FOOTER_ALIGN = {
  start: "justify-start",
  end: "justify-end",
  between: "justify-between",
} as const;

export function CardFooter({ className, align = "end", ...props }: CardFooterProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-b-card border-t border-line bg-mist/60 px-5 py-3.5 sm:px-6",
        FOOTER_ALIGN[align],
        className
      )}
      {...props}
    />
  );
}
