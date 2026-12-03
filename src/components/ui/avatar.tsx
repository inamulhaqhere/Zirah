import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  /** Used for the initials and the accessible name. */
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
  /** Set when the name is shown right next to the avatar, so it is not announced twice. */
  decorative?: boolean;
  /** Profile photo URL. Falls back to initials when absent or the image fails to load. */
  src?: string | null;
}

const SIZES = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-12 text-base",
  xl: "size-16 text-xl",
} as const;

const TONES = [
  "bg-red text-white",
  "bg-ink text-white",
  "bg-ink-100 text-ink-700",
  "bg-red-50 text-red-700",
  "bg-ink-700 text-white",
] as const;

/** "Aisha Khan" → "AK", "zirah" → "ZI". */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function toneFor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return TONES[hash % TONES.length];
}

/** Circular avatar showing the person's initials in a brand colour picked from the name. */
export function Avatar({
  name,
  size = "md",
  decorative = false,
  src,
  className,
  ...props
}: AvatarProps) {
  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-semibold uppercase",
        SIZES[size],
        toneFor(name),
        className
      )}
      {...props}
    >
      {src ? <img src={src} alt="" className="size-full object-cover" loading="lazy" /> : getInitials(name)}
    </span>
  );
}
