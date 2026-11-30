"use client";

import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "./cn";
import { firstFocusable, trapTabKey } from "./focus";

const noopSubscribe = () => () => {};

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  /** Accessible title, shown in the header. Required. */
  title: ReactNode;
  /** Accessible description (`aria-describedby`). */
  description?: ReactNode;
  children?: ReactNode;
  /** Footer slot, usually the buttons. */
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  /** Whether the backdrop, the close button and Escape may close the modal. */
  dismissible?: boolean;
  /** Element to focus when the dialog opens: the first focusable control or the dialog panel. */
  initialFocus?: "first" | "panel";
  closeLabel?: string;
  className?: string;
}

const SIZES = {
  sm: "sm:max-w-md",
  md: "sm:max-w-xl",
  lg: "sm:max-w-3xl",
  xl: "sm:max-w-5xl",
} as const;

/**
 * Accessible dialog rendered in a portal: focus is trapped, Escape closes it,
 * the page behind is locked and focus returns to the trigger.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  dismissible = true,
  initialFocus = "first",
  closeLabel = "Close dialog",
  className,
}: ModalProps) {
  // False during SSR and the first client render, true once hydrated: a portal can only be created in the browser.
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Lock the page and listen for Escape while open.
  useEffect(() => {
    if (!open) return;
    const { overflow, paddingRight } = document.body.style;
    document.body.style.overflow = "hidden";

    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && dismissible) onCloseRef.current();
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
      previouslyFocused?.focus();
    };
  }, [open, dismissible]);

  // Move focus into the dialog once it is in the DOM.
  useEffect(() => {
    if (!open || !mounted) return;
    const panel = panelRef.current;
    if (!panel) return;
    const first = firstFocusable(panel);
    if (initialFocus === "first" && first) first.focus();
    else panel.focus();
  }, [open, mounted, initialFocus]);

  if (!mounted || !open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="absolute inset-0 animate-zirah-fade bg-ink/55 backdrop-blur-[2px]"
        aria-hidden
        onClick={dismissible ? onClose : undefined}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        onKeyDown={(event) => trapTabKey(event, event.currentTarget)}
        className={cn(
          "relative z-10 flex max-h-[92vh] w-full animate-zirah-rise flex-col rounded-t-panel border border-line bg-white text-ink shadow-lift outline-none sm:rounded-panel",
          SIZES[size],
          className
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="font-sans text-lg leading-snug font-semibold tracking-normal">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-sm text-muted">
                {description}
              </p>
            )}
          </div>
          {dismissible && (
            <button
              type="button"
              onClick={onClose}
              className="-mr-2 -mt-1 shrink-0 rounded-full p-2 text-muted transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <X className="size-5" strokeWidth={1.75} aria-hidden />
              <span className="sr-only">{closeLabel}</span>
            </button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line bg-mist/60 px-5 py-3.5 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
