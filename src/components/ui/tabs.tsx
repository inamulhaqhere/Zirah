"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "./cn";

export interface TabItem {
  value: string;
  label: ReactNode;
  icon?: LucideIcon;
  /** Small count shown after the label. */
  count?: number;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  /** Controlled value. */
  value?: string;
  /** Initial value for uncontrolled use (defaults to the first tab). */
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Visual style. */
  variant?: "pills" | "underline";
  /**
   * Stable base id shared with `<TabPanel id>` so tabs and panels are linked.
   * Defaults to a generated id.
   */
  id?: string;
  className?: string;
  "aria-label"?: string;
}

/**
 * Tab list with automatic activation: ArrowLeft/ArrowRight/Home/End move the
 * focus and select the tab. Render the content with `<TabPanel>`.
 */
export function Tabs({
  items,
  value,
  defaultValue,
  onValueChange,
  variant = "pills",
  id,
  className,
  "aria-label": ariaLabel = "Tabs",
}: TabsProps) {
  const generated = useId();
  const baseId = id ?? generated;
  const [internal, setInternal] = useState(defaultValue ?? items[0]?.value ?? "");
  const active = value ?? internal;

  const select = (next: string) => {
    setInternal(next);
    onValueChange?.(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const enabled = items.filter((item) => !item.disabled);
    const currentIndex = enabled.findIndex((item) => item.value === active);
    let nextIndex = currentIndex;

    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % enabled.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + enabled.length) % enabled.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = enabled.length - 1;
    else return;

    event.preventDefault();
    const target = enabled[nextIndex];
    if (!target) return;
    select(target.value);
    document.getElementById(`${baseId}-${target.value}`)?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      className={cn(
        "flex max-w-full items-center overflow-x-auto",
        variant === "pills" && "gap-1 rounded-full border border-line bg-mist/70 p-1",
        variant === "underline" && "gap-6 border-b border-line",
        className
      )}
    >
      {items.map((item) => {
        const selected = item.value === active;
        const Icon = item.icon;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            id={`${baseId}-${item.value}`}
            aria-selected={selected}
            aria-controls={`${baseId}-${item.value}-panel`}
            tabIndex={selected ? 0 : -1}
            disabled={item.disabled}
            onClick={() => select(item.value)}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-full text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4",
              variant === "pills" && "px-4 py-2",
              variant === "pills" && (selected ? "bg-white text-ink shadow-soft" : "text-muted hover:text-ink"),
              variant === "underline" && "-mb-px border-b-2 px-1 py-3",
              variant === "underline" &&
                (selected ? "border-red text-red" : "border-transparent text-muted hover:text-ink")
            )}
          >
            {Icon && <Icon strokeWidth={1.75} aria-hidden />}
            {item.label}
            {item.count !== undefined && (
              <span className="rounded-full bg-ink-100 px-2 py-0.5 text-xs leading-4 font-semibold text-ink-700 tabular-nums">
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export interface TabPanelProps {
  /** The tab value this panel belongs to. */
  value: string;
  /** Current tab value; the panel renders only when it matches `value`. */
  active?: string;
  /** Same `id` given to `<Tabs>` (required to link tab and panel). */
  id?: string;
  className?: string;
  children?: ReactNode;
}

export function TabPanel({ value, active, id, className, children }: TabPanelProps) {
  if (value !== active) return null;
  const labelledBy = id ? `${id}-${value}` : undefined;
  return (
    <div
      role="tabpanel"
      id={labelledBy ? `${labelledBy}-panel` : undefined}
      aria-labelledby={labelledBy}
      tabIndex={0}
      className={cn("rounded-card focus-visible:outline-offset-4", className)}
    >
      {children}
    </div>
  );
}
