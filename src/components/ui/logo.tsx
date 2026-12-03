import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "./cn";

export type LogoVariant = "lockup" | "wordmark" | "stacked" | "symbol";
/**
 * Tone of the artwork, not of the surface behind it:
 * - `dark`  – brand red Z with ink text, for light surfaces (default).
 * - `light` – lifted red Z with white text, for ink/charcoal surfaces.
 */
export type LogoTone = "dark" | "light";

/**
 * The official marks are text-based SVGs drawn with Inter. They are rendered
 * inline (instead of through `<img>`) so they use the page's self-hosted
 * Inter Variable web font and look the same on every machine.
 */
const MARK_FONT = '"Inter Variable", "Helvetica Neue", Arial, sans-serif';

/** Brand red of the Z and the stacked rule on light surfaces. */
const RED = "#D80018";
/** Same red lifted for ink/charcoal surfaces, where #D80018 reads as a dark shape at 3.2:1. */
const RED_ON_DARK = "#FF3B30";
/** Ink of the lettering in the dark artwork. */
const INK = "#171B29";
/** Lettering of the light artwork. */
const WHITE = "#FFFFFF";

interface Mark {
  /** Intrinsic size of the official file. */
  width: number;
  height: number;
  viewBox: string;
  alt: string;
  /** Red of the Z and the stacked rule in this mark's tone. */
  z: string;
  /** `z` fills the Z and the stacked rule, so a caller can drop the accent. */
  art: (z: string) => ReactNode;
}

/* ── Zirah | ACADEMY lockup: public/brand/header-lockup.svg (identical to zirah-academy-logo.svg) ── */
const LOCKUP_DARK: Mark = {
  width: 760,
  height: 150,
  viewBox: "0 0 760 150",
  alt: "Zirah Academy",
  z: RED,
  art: (z) => (
    <>
      <text x={6} y={98} fontFamily={MARK_FONT} fontSize={100} fontWeight={750} letterSpacing={-3}>
        <tspan fill={z}>Z</tspan>
        <tspan fill={INK}>irah</tspan>
      </text>
      <line x1={265} y1={34} x2={265} y2={116} stroke="#D9DDE7" strokeWidth={3} />
      <text x={300} y={94} fontFamily={MARK_FONT} fontSize={30} fontWeight={650} letterSpacing={11} fill={INK}>
        ACADEMY
      </text>
    </>
  ),
};

/* ── public/brand/zirah-academy-logo-white.svg ── */
const LOCKUP_LIGHT: Mark = {
  ...LOCKUP_DARK,
  z: RED_ON_DARK,
  art: (z) => (
    <>
      <text x={6} y={98} fontFamily={MARK_FONT} fontSize={100} fontWeight={750} letterSpacing={-3}>
        <tspan fill={z}>Z</tspan>
        {/* 5 units ≈ 1px at the 30px rail height: the capital needs air before lowercase. */}
        <tspan fill={WHITE} dx={5}>irah</tspan>
      </text>
      <line x1={265} y1={34} x2={265} y2={116} stroke="#657080" strokeWidth={3} />
      <text x={300} y={94} fontFamily={MARK_FONT} fontSize={30} fontWeight={650} letterSpacing={11} fill={WHITE}>
        ACADEMY
      </text>
    </>
  ),
};

/* ── public/brand/zirah-logo.svg ── */
const WORDMARK_DARK: Mark = {
  width: 620,
  height: 150,
  viewBox: "0 0 620 150",
  alt: "Zirah",
  z: RED,
  art: (z) => (
    <text x={8} y={112} fontFamily={MARK_FONT} fontSize={112} fontWeight={750} letterSpacing={3}>
      <tspan fill={z}>Z</tspan>
      <tspan fill={INK}>IRAH</tspan>
    </text>
  ),
};

/* ── public/brand/zirah-logo-white.svg ── */
const WORDMARK_LIGHT: Mark = {
  ...WORDMARK_DARK,
  z: RED_ON_DARK,
  art: (z) => (
    <text x={8} y={112} fontFamily={MARK_FONT} fontSize={112} fontWeight={750} letterSpacing={3}>
      <tspan fill={z}>Z</tspan>
      <tspan fill={WHITE}>IRAH</tspan>
    </text>
  ),
};

/* ── public/brand/zirah-academy-stacked.svg ── */
const STACKED_DARK: Mark = {
  width: 480,
  height: 250,
  viewBox: "0 0 480 250",
  alt: "Zirah Academy",
  z: RED,
  art: (z) => (
    <>
      <text x={240} y={126} textAnchor="middle" fontFamily={MARK_FONT} fontSize={112} fontWeight={750} letterSpacing={-4}>
        <tspan fill={z}>Z</tspan>
        <tspan fill={INK}>irah</tspan>
      </text>
      <text x={240} y={184} textAnchor="middle" fontFamily={MARK_FONT} fontSize={30} fontWeight={650} letterSpacing={14} fill={INK}>
        ACADEMY
      </text>
      <rect x={186} y={211} width={108} height={5} rx={2.5} fill={z} />
    </>
  ),
};

/* The brand package has no white stacked file. Same geometry as the dark
   stacked mark, with only the ink fills switched to white. */
const STACKED_LIGHT: Mark = {
  ...STACKED_DARK,
  z: RED_ON_DARK,
  art: (z) => (
    <>
      <text x={240} y={126} textAnchor="middle" fontFamily={MARK_FONT} fontSize={112} fontWeight={750} letterSpacing={-4}>
        <tspan fill={z}>Z</tspan>
        <tspan fill={WHITE}>irah</tspan>
      </text>
      <text x={240} y={184} textAnchor="middle" fontFamily={MARK_FONT} fontSize={30} fontWeight={650} letterSpacing={14} fill={WHITE}>
        ACADEMY
      </text>
      <rect x={186} y={211} width={108} height={5} rx={2.5} fill={z} />
    </>
  ),
};

/* ── public/brand/zirah-symbol.svg: the official red Z ── */
const SYMBOL: Mark = {
  width: 160,
  height: 160,
  viewBox: "0 0 160 160",
  alt: "Zirah Academy",
  z: RED,
  art: (z) => (
    <text x={80} y={123} textAnchor="middle" fontFamily={MARK_FONT} fontSize={142} fontWeight={750} letterSpacing={-8} fill={z}>
      Z
    </text>
  ),
};

/* The symbol takes the lifted red on charcoal too, so the collapsed rail matches the lockup. */
const SYMBOL_LIGHT: Mark = { ...SYMBOL, z: RED_ON_DARK };

const MARKS: Record<LogoVariant, { dark: Mark; light: Mark }> = {
  lockup: { dark: LOCKUP_DARK, light: LOCKUP_LIGHT },
  wordmark: { dark: WORDMARK_DARK, light: WORDMARK_LIGHT },
  stacked: { dark: STACKED_DARK, light: STACKED_LIGHT },
  symbol: { dark: SYMBOL, light: SYMBOL_LIGHT },
};

const DEFAULT_HEIGHT: Record<LogoVariant, number> = {
  lockup: 32,
  wordmark: 28,
  stacked: 80,
  symbol: 32,
};

export interface LogoProps {
  /** `lockup` = Zirah | ACADEMY (the only mark allowed in headers); `symbol` = the red Z. */
  variant?: LogoVariant;
  tone?: LogoTone;
  /** Height in px; width follows the official aspect ratio. */
  height?: number;
  /** Link target; pass `null` to render the mark without a link. Defaults to `/`. */
  href?: string | null;
  className?: string;
  /** Uploaded brand artwork; when set it replaces the inline mark. */
  srcHref?: string | null;
}

/**
 * Official Zirah Academy mark. The artwork above is the markup of the SVG
 * files in `public/brand`, transcribed for JSX. Text, coordinates, colours
 * and sizes are unchanged; only the font-family name follows the page stack.
 * Never redraw or reshape it.
 */
export function Logo({ variant = "lockup", tone = "dark", height, href = "/", className, srcHref }: LogoProps) {
  const h = height ?? DEFAULT_HEIGHT[variant];
  const mark = MARKS[variant][tone];
  const w = Math.round((mark.width / mark.height) * h);
  const z = mark.z;
  // Inside its link the mark is decorative (the link carries the name);
  // standalone it is an image with its own name.
  const standalone = href === null;

  const image = srcHref ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={srcHref} alt={standalone ? mark.alt : ""} aria-hidden={standalone ? undefined : true} style={{ height: h }} className={cn("block w-auto shrink-0 object-contain", className)} />
  ) : (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={mark.viewBox}
      width={w}
      height={h}
      role={standalone ? "img" : undefined}
      aria-label={standalone ? mark.alt : undefined}
      aria-hidden={standalone ? undefined : true}
      focusable="false"
      className={cn("block h-auto w-auto shrink-0", className)}
    >
      {standalone && <title>{mark.alt}</title>}
      {mark.art(z)}
    </svg>
  );

  if (standalone) return image;

  return (
    <Link href={href} aria-label="Zirah Academy — home" className="inline-flex shrink-0 rounded-full">
      {image}
    </Link>
  );
}
