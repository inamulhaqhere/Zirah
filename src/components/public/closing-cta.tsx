import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { PROMISE, TAGLINE } from "@/content/brand";
import { Container } from "./section";
import { SiteCopy } from "./site-copy";

/** Closing call to action on an ink panel, carrying the tagline and the promise. */
export function ClosingCta({ show = true }: { show?: boolean } = {}) {
  if (!show) return null;
  return (
    <section aria-labelledby="home-cta-title" className="bg-white pt-4 pb-20 lg:pb-28">
      <Container>
        <div className="zirah-on-dark relative overflow-hidden rounded-panel bg-ink px-7 py-12 text-white sm:px-12 sm:py-16 lg:px-20 lg:py-20">
          {/* Red corner marks. */}
          <span aria-hidden className="absolute top-0 left-0 h-1.5 w-32 bg-red" />
          <span aria-hidden className="absolute right-0 bottom-0 h-1.5 w-32 bg-red" />

          <div className="max-w-3xl">
            <p className="font-sans text-xs font-bold tracking-[0.2em] text-white/60">
              <SiteCopy contentKey="home.cta.tagline" fallback={TAGLINE} />
            </p>
            <h2 id="home-cta-title" className="mt-5 font-display text-3xl leading-tight text-white sm:text-4xl lg:text-[2.75rem]">
              <SiteCopy contentKey="home.cta.title" fallback={PROMISE} multiline />
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/75">
              <SiteCopy
                contentKey="home.cta.intro"
                fallback="Choose a program, join a batch and start learning with people who want you to succeed."
                multiline
              />
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <ButtonLink href="/register" size="lg" rightIcon={<ArrowRight />}>
                <SiteCopy contentKey="home.cta.primary" fallback="Join the Academy" />
              </ButtonLink>
              <Link
                href="/courses"
                className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-white underline decoration-2 underline-offset-[6px] hover:text-white/85"
              >
                <SiteCopy contentKey="home.cta.secondary" fallback="Explore programs" />
                <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
