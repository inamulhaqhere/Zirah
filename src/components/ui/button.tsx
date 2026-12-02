import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";
import { Spinner } from "./spinner";

export type ButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-red text-white shadow-[0_6px_16px_rgba(216,0,24,0.22)] hover:bg-red-800 hover:shadow-[0_8px_20px_rgba(216,0,24,0.28)] active:bg-red-900",
  secondary:
    "border border-ink bg-transparent text-ink hover:bg-ink hover:text-white active:bg-ink-800",
  accent:
    "bg-accent text-accent-fg shadow-[0_6px_16px_rgba(31,111,92,0.22)] hover:bg-accent/90 active:bg-accent/80",
  ghost: "text-ink hover:bg-ink/5 hover:text-red active:bg-ink/10",
  danger: "border border-red-600 bg-white text-red-700 hover:bg-red hover:text-white active:bg-red-800",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-base",
};

const BASE =
  "inline-flex select-none items-center justify-center gap-2 rounded-full text-center font-semibold transition-[background-color,border-color,color,box-shadow] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-60 disabled:shadow-none";

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

/** Shared class builder so custom triggers can match the button look. */
export function buttonClasses({ variant = "primary", size = "md", className }: ButtonStyleOptions = {}) {
  return cn(BASE, VARIANTS[variant], SIZES[size], className);
}

function ButtonContent({ leftIcon, rightIcon, children }: ButtonContentProps) {
  return (
    <>
      {leftIcon && (
        <span className="flex shrink-0 [&>svg]:size-4" aria-hidden>
          {leftIcon}
        </span>
      )}
      {children}
      {rightIcon && (
        <span className="flex shrink-0 [&>svg]:size-4" aria-hidden>
          {rightIcon}
        </span>
      )}
    </>
  );
}

interface ButtonContentProps {
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  children?: ReactNode;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and disables the button. */
  loading?: boolean;
  /** Screen-reader text announced while `loading` (default "Loading"). */
  loadingText?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  loadingText = "Loading",
  leftIcon,
  rightIcon,
  type = "button",
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      data-slot="button"
      data-variant={variant}
      className={buttonClasses({ variant, size, className })}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <>
          <Spinner label={null} tone="inherit" />
          <span className="sr-only">{loadingText}</span>
          {children}
        </>
      ) : (
        <ButtonContent leftIcon={leftIcon} rightIcon={rightIcon}>
          {children}
        </ButtonContent>
      )}
    </button>
  );
}

export interface ButtonLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  /** Open the link in a new tab (external links only). */
  newTab?: boolean;
}

/**
 * Anchor styled as a button. Internal paths use next/link;
 * absolute URLs (https:, mailto:, tel:) render a plain anchor.
 */
export function ButtonLink({ href, variant, size, leftIcon, rightIcon, newTab, className, ...props }: ButtonLinkProps) {
  const classes = buttonClasses({ variant, size, className });
  const content = (
    <ButtonContent leftIcon={leftIcon} rightIcon={rightIcon}>
      {props.children}
    </ButtonContent>
  );

  if (/^[a-z][a-z\d+.-]*:/i.test(href)) {
    return (
      <a
        href={href}
        className={classes}
        {...props}
        data-slot="button"
        data-variant={variant ?? "primary"}
        target={newTab ? "_blank" : props.target}
        rel={newTab ? "noopener noreferrer" : props.rel}
      >
        {content}
      </a>
    );
  }

  return (
    <Link href={href} className={classes} data-slot="button" data-variant={variant ?? "primary"} {...props}>
      {content}
    </Link>
  );
}
