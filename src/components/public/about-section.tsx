import Image from "next/image";
import { Eye, HeartHandshake, Rocket, type LucideIcon } from "lucide-react";
import { PURPOSE } from "@/content/brand";
import { ArrowLink, Container, Eyebrow } from "./section";
import { EditableText } from "./visual-editor";

const ICONS: Record<(typeof PURPOSE)[number]["key"], LucideIcon> = {
  vision: Eye,
  belief: HeartHandshake,
  mission: Rocket,
};

/** Home "About" section: the story in brief, the Vision, Belief and Mission verbatim, and the campus. */
export function AboutSection({ copy = {} }: { copy?: { title?: string; body?: string; link?: string } }) {
  return (
    <section aria-labelledby="home-about-title" className="bg-white py-20 lg:py-28">
      <Container>
        <div className="grid gap-12 lg:grid-cols-[1.05fr_1px_1fr] lg:gap-12 xl:grid-cols-[1fr_1px_1.05fr_1.1fr] xl:gap-14">
          <div>
            <Eyebrow>ABOUT ZIRAH ACADEMY</Eyebrow>
            <EditableText
              contentKey="home.about.title"
              fallback={copy.title ?? "Build a stronger, smarter, and more open community."}
              as="h2"
              className="mt-4 text-balance"
              label="About heading"
            />
            <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">
              <EditableText
                contentKey="home.about.body"
                fallback={copy.body ?? "A learning community where people discover the field, practise it properly and help each other go further."}
                as="span"
                multiline
                label="About paragraph"
              />
            </p>
            <ArrowLink href="/about" className="mt-8">
              <EditableText contentKey="home.about.link" fallback={copy.link ?? "Our Story"} as="span" label="About link label" />
            </ArrowLink>
          </div>

          <div aria-hidden className="hidden bg-line lg:block" />

          <ul className="space-y-8">
            {PURPOSE.map(({ key, label, text }, index) => {
              const Icon = ICONS[key];
              return (
                <li key={key} className="relative grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5">
                  {/* Thread joining the three statements. */}
                  {index < PURPOSE.length - 1 && (
                    <span aria-hidden className="absolute top-12 left-5 h-[calc(100%-2.5rem)] w-px bg-line" />
                  )}
                  <span className="relative z-10 flex size-10 items-center justify-center rounded-full border border-red bg-white text-red">
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <h3 className="self-center font-sans text-lg font-semibold tracking-normal text-ink">{label}</h3>
                  <p className="col-start-2 max-w-sm text-sm leading-relaxed text-ink-600">{text}</p>
                </li>
              );
            })}
          </ul>

          <figure className="relative hidden xl:block">
            <div aria-hidden className="absolute -right-3 -bottom-3 h-full w-full rounded-panel bg-red-100" />
            <div className="relative h-full min-h-[380px] overflow-hidden rounded-panel border border-line shadow-soft">
              <Image
                src="/images/campus-building.jpg"
                alt="The glass-fronted Zirah Academy building"
                fill
                sizes="(min-width: 1280px) 30vw, 0px"
                className="object-cover"
              />
            </div>
          </figure>
        </div>
      </Container>
    </section>
  );
}
