import { cn } from "@/components/ui/cn";
import { Container } from "./section";

export interface StatBandFigure {
  /** The real count, taken from the public catalogue or division list. */
  value: number;
  /** One line naming exactly what is counted. */
  label: string;
}

/** Column count for 2, 3 or 4 figures — the band is designed for all three. */
function figureColumns(count: number) {
  if (count <= 2) return "sm:grid-cols-2";
  if (count === 3) return "sm:grid-cols-3";
  return "sm:grid-cols-2 lg:grid-cols-4";
}

/**
 * Home proof band: full-bleed warm-ink strip carrying only counts that the
 * page can read from live data. Pure presentational — the caller supplies
 * the figures, so nothing here can invent a number.
 */
export function StatBand({ figures }: { figures: StatBandFigure[] }) {
  const shown = figures.slice(0, 4);
  if (shown.length < 2) return null;

  return (
    <section
      aria-labelledby="home-stats-title"
      className="zirah-on-dark relative isolate overflow-hidden bg-ink py-20 text-white lg:py-24"
    >
      {/* Brand marks: red corner rule and an oversized watermark letter. */}
      <span aria-hidden className="absolute top-0 left-0 h-1.5 w-32 bg-red" />
      <span
        aria-hidden
        className="pointer-events-none absolute -top-16 right-0 font-display text-[22rem] leading-none text-white/[0.04] select-none"
      >
        Z
      </span>

      <Container>
        <div className="max-w-2xl">
          <p className="flex items-center gap-3 text-xs font-bold tracking-[0.2em] text-white/60 uppercase">
            <span>BY THE NUMBERS</span>
            <span aria-hidden className="h-0.5 w-10 shrink-0 rounded-full bg-red" />
          </p>
          <h2
            id="home-stats-title"
            className="mt-4 font-display text-3xl leading-tight text-white sm:text-4xl"
          >
            The Academy in numbers.
          </h2>
          <p className="mt-4 max-w-[60ch] text-lg leading-relaxed text-white/70">
            Counted from the live public catalogue, not from a slide.
          </p>
        </div>

        <dl className={cn("mt-12 grid grid-cols-1 gap-x-10 gap-y-10", figureColumns(shown.length))}>
          {shown.map((figure) => (
            <div key={figure.label} className="border-t border-white/15 pt-6">
              <dt className="text-sm font-medium text-white/65">{figure.label}</dt>
              <dd className="mt-3 font-display text-[clamp(2.75rem,7vw,4.5rem)] leading-none tracking-[-0.02em] text-white tabular-nums">
                {figure.value.toLocaleString("en-US")}
              </dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
