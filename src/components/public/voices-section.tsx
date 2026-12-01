import Link from "next/link";
import { ArrowRight, Quote } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { Container, Eyebrow } from "./section";

export interface VoiceItem {
  id: string;
  quote: string;
  name: string;
  programme: string;
  division: string | null;
  outcome: string | null;
}

/**
 * Home voices section. The owner publishes quotes from the admin console, so
 * the section renders only what is published today — an empty list means no
 * section, never a placeholder.
 */
export function VoicesSection({ items }: { items: VoiceItem[] }) {
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="home-voices-title" className="bg-surface-2 py-20 lg:py-28">
      <Container>
        <div className="max-w-2xl">
          <Eyebrow>VOICES</Eyebrow>
          <h2 id="home-voices-title" className="mt-4 text-balance">
            In their own words.
          </h2>
          <p className="mt-5 max-w-[65ch] text-lg leading-relaxed text-muted">
            Students and alumni on learning, practising and growing at ZIRAH Academy.
          </p>
        </div>

        <ul className="mt-12 grid gap-6 sm:grid-cols-2">
          {items.map((testimonial, index) => (
            <li
              key={testimonial.id}
              className={cn(
                "min-w-0",
                index === items.length - 1 && items.length % 2 === 1 && "sm:col-span-2",
              )}
            >
              <figure className="flex h-full flex-col rounded-panel border border-border bg-surface p-7 shadow-soft sm:p-8">
                <Quote aria-hidden className="size-7 shrink-0 text-accent/60" strokeWidth={1.5} />
                <blockquote className="mt-5 flex-1">
                  <p className="max-w-[65ch] font-display text-xl leading-relaxed text-text [text-wrap:pretty] lg:text-[1.375rem]">
                    {testimonial.quote}
                  </p>
                </blockquote>
                <figcaption className="mt-7 border-t border-border pt-5">
                  <cite className="font-sans text-sm font-semibold not-italic text-text">
                    {testimonial.name}
                  </cite>
                  <p className="mt-1 text-sm text-muted">{testimonial.programme}</p>
                  {(testimonial.division || testimonial.outcome) && (
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      {[testimonial.division, testimonial.outcome].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>

        <div className="mt-12">
          <Link
            href="/courses"
            className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Explore the programmes
            <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
          </Link>
        </div>
      </Container>
    </section>
  );
}
