import Image from "next/image";
import { ArrowRight, FlaskConical, Presentation, Users, type LucideIcon } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { PROMISE } from "@/content/brand";
import { Eyebrow } from "./section";
import { EditableText } from "./visual-editor";

const FACTS: { icon: LucideIcon; label: string }[] = [
  { icon: Presentation, label: "Mentor-led sessions" },
  { icon: FlaskConical, label: "Hands-on labs" },
  { icon: Users, label: "National & International divisions" },
];

/** Home hero: promise-led headline on the left, classroom photo on the right. */
export type HeroCopy = {
  eyebrow?: string;
  title?: string;
  accent?: string;
  promise?: string;
  primary?: string;
  primaryHref?: string;
  secondary?: string;
  secondaryHref?: string;
};

export function HomeHero({ copy = {} }: { copy?: HeroCopy }) {
  return (
    <section
      aria-labelledby="hero-title"
      className="relative overflow-hidden bg-mist pb-16 -mt-16 pt-16 lg:-mt-18 lg:pt-18 lg:pb-20"
    >
      {/* Soft light sweep behind the text, as in the brand reference. */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-0 left-[-20%] -z-10 h-[130%] w-[70%] rotate-[-14deg] bg-white/70 blur-3xl"
      />

      <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14 lg:pl-8 lg:pr-0">
        <div className="py-4 lg:py-24">
          <Eyebrow>
            <EditableText contentKey="home.hero.eyebrow" fallback={copy.eyebrow ?? "LEARN · BUILD · BELONG"} label="Hero eyebrow" />
          </Eyebrow>

          <h1
            id="hero-title"
            className="mt-6 font-display text-[2.75rem] leading-[1.04] tracking-tight text-ink sm:text-6xl lg:text-[4.25rem]"
          >
            <EditableText contentKey="home.hero.title" fallback={copy.title ?? "Mastery. Originality."} as="span" label="Hero headline" />
            <br />
            <span className="text-red">
              <EditableText contentKey="home.hero.accent" fallback={copy.accent ?? "Belonging."} as="span" label="Hero headline accent" />
            </span>
          </h1>

          <p className="mt-6 max-w-md text-lg leading-relaxed text-muted">
            <EditableText contentKey="home.hero.promise" fallback={copy.promise ?? PROMISE} as="span" multiline label="Hero promise" />
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href={copy.primaryHref ?? "/courses"} size="lg" rightIcon={<ArrowRight />}>
              <EditableText contentKey="home.hero.primary" fallback={copy.primary ?? "Explore Programs"} as="span" label="Primary button label" />
            </ButtonLink>
            <ButtonLink href={copy.secondaryHref ?? "/register"} size="lg" variant="secondary">
              <EditableText contentKey="home.hero.secondary" fallback={copy.secondary ?? "Join the Academy"} as="span" label="Secondary button label" />
            </ButtonLink>
          </div>
        </div>

        <div className="relative aspect-[16/11] overflow-hidden rounded-panel border border-line shadow-card lg:aspect-auto lg:h-full lg:min-h-[580px] lg:rounded-none lg:border-0 lg:shadow-none lg:[clip-path:polygon(11%_0,100%_0,100%_100%,0_100%)]">
          <Image
            src="/images/hero-classroom.jpg"
            alt="Students working together on laptops in a bright, open Zirah Academy classroom"
            fill
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-ink/10" aria-hidden />

          <ul className="zirah-glass absolute right-4 bottom-4 flex flex-col gap-2.5 rounded-card border p-4 sm:right-6 sm:bottom-6 sm:w-72">
            {FACTS.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-3 text-sm font-semibold text-ink">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-700">
                  <Icon className="size-4" strokeWidth={1.75} aria-hidden />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
