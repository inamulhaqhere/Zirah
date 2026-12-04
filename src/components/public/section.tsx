import type { HTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/components/ui/cn";

/** Shared page container of the public site. */
export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8", className)}>{children}</div>;
}

/** Short label above a heading: small capitals followed by a short red rule. */
export function Eyebrow({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <p className={cn("flex items-center gap-3 text-xs font-bold tracking-[0.2em] text-ink uppercase", className)}>
      <span>{children}</span>
      <span className="h-0.5 w-10 shrink-0 rounded-full bg-red" aria-hidden />
    </p>
  );
}

export interface SectionHeadingProps {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Heading level. Pages that already have an `h1` use `h2` (default). */
  as?: "h1" | "h2";
  id?: string;
  /** `id` of the section, used by `aria-labelledby`. */
  labelledBy?: string;
  align?: "start" | "center";
  className?: string;
}

/** Eyebrow + heading + supporting line for a page or a section. */
export function SectionHeading({ eyebrow, title, description, as: Tag = "h2", id, align = "start", className }: SectionHeadingProps) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && <Eyebrow className={cn(align === "center" && "justify-center")}>{eyebrow}</Eyebrow>}
      <Tag id={id} className="mt-4 text-balance">
        {title}
      </Tag>
      {description && <p className="mt-4 text-lg leading-relaxed text-muted">{description}</p>}
    </div>
  );
}

/** Text link with an arrow, for "learn more" style actions. */
export function ArrowLink({
  href,
  children,
  className,
  onDark = false,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  /** Light-coloured link for ink surfaces. */
  onDark?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex items-center gap-2 rounded-full text-sm font-semibold underline decoration-red decoration-2 underline-offset-[6px] transition-colors",
        onDark ? "text-white hover:text-white/85 focus-visible:outline-white" : "text-ink hover:text-red",
        className
      )}
    >
      {children}
      <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transform-none" strokeWidth={2} aria-hidden />
    </Link>
  );
}

/** Standard vertical rhythm of a public section: alternates white and mist surfaces. */
export function Section({
  tone = "white",
  className,
  show = true,
  children,
  ...props
}: { tone?: "white" | "mist"; show?: boolean } & Omit<HTMLAttributes<HTMLElement>, "title">) {
  if (!show) return null;
  return (
    <section
      className={cn("py-20 lg:py-28", tone === "white" ? "bg-white" : "bg-mist", className)}
      {...props}
    >
      {children}
    </section>
  );
}
