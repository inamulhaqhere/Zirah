"use client";

import Link from "next/link";
import { MoreHorizontal } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "./cn";

export interface RowMenuAction {
  label: string;
  href?: string;
  onSelect?: () => void;
  icon?: ReactNode;
  description?: string;
  danger?: boolean;
  disabled?: boolean;
}

export interface RowMenuProps {
  items: RowMenuAction[];
  /** Accessible name; include the row identity, e.g. "Actions for Amina Khan". */
  label?: string;
  align?: "start" | "end";
  className?: string;
}

/**
 * The compact "⋯" actions menu for a table row. A real menu: Escape closes,
 * arrows move, and focus returns to the trigger.
 */
export function RowMenu({ items, label = "Row actions", align = "end", className }: RowMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      const first = rootRef.current?.querySelector<HTMLElement>('[role="menuitem"]');
      first?.focus();
    }
  }, [open]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
      return;
    }
    if (!open) return;
    const nodes = Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const index = nodes.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (event.key === "ArrowDown") next = (index + 1) % nodes.length;
    else if (event.key === "ArrowUp") next = (index - 1 + nodes.length) % nodes.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = nodes.length - 1;
    else return;
    event.preventDefault();
    nodes[next]?.focus();
  };

  if (items.length === 0) return null;

  return (
    <div ref={rootRef} className={cn("relative inline-flex", className)} onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className={cn(
          "inline-flex size-8 items-center justify-center rounded-control text-muted transition-colors hover:bg-mist hover:text-ink",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          open && "bg-mist text-ink",
        )}
      >
        <MoreHorizontal className="size-4" strokeWidth={2} aria-hidden />
      </button>
      {open ? (
        <div
          role="menu"
          aria-label={label}
          className={cn(
            "absolute top-full z-30 mt-1 w-52 animate-zirah-rise rounded-card border border-line bg-white p-1.5 shadow-lift",
            align === "end" ? "right-0" : "left-0",
          )}
        >
          {items.map((item) => {
            const className = cn(
              "flex w-full items-start gap-2.5 rounded-control px-2.5 py-2 text-left text-sm transition-colors",
              item.danger ? "text-red-700 hover:bg-red-50" : "text-ink hover:bg-mist",
              item.disabled && "pointer-events-none opacity-50",
            );
            const body = (
              <>
                {item.icon ? <span className="mt-0.5 shrink-0 text-muted">{item.icon}</span> : null}
                <span className="min-w-0">
                  <span className="block">{item.label}</span>
                  {item.description ? <span className="block text-xs text-muted">{item.description}</span> : null}
                </span>
              </>
            );

            if (item.href) {
              return (
                <Link key={item.label} role="menuitem" href={item.href} className={className} onClick={() => setOpen(false)}>
                  {body}
                </Link>
              );
            }
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                className={className}
                onClick={() => {
                  setOpen(false);
                  item.onSelect?.();
                }}
              >
                {body}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
