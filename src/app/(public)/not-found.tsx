import Link from "next/link";
import { ArrowRight, BookOpenText, Compass, Home, Search } from "lucide-react";
import { Container } from "@/components/public/section";

const SUGGESTIONS = [
  { href: "/courses", label: "Course catalogue", note: "Every published programme, with prerequisites", icon: Compass },
  { href: "/blog", label: "Blog", note: "Practical guides from our mentors", icon: BookOpenText },
  { href: "/divisions", label: "Divisions", note: "How the two schools differ", icon: Search },
];

/** Shown for unknown public pages and for course slugs that are not published. */
export default function PublicNotFound() {
  return (
    <main id="main-content" className="flex-1 bg-white py-20 lg:py-28">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-display text-[clamp(4rem,14vw,9rem)] leading-none tracking-tight text-line" aria-hidden="true">
            404
          </p>
          <h1 className="mt-2 text-3xl tracking-tight sm:text-4xl">This page is not here</h1>
          <p className="mt-3 text-base leading-relaxed text-muted">
            The page may have moved, or the link may be wrong. Here is the quickest way back to something useful.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-ink/90"
            >
              <Home className="size-4" aria-hidden="true" /> Home
            </Link>
            <Link
              href="/courses"
              className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-semibold transition hover:border-ink/40 hover:bg-mist"
            >
              Browse courses <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <ul className="mx-auto mt-14 grid max-w-3xl gap-3 sm:grid-cols-3">
          {SUGGESTIONS.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="group flex h-full flex-col rounded-2xl border border-line p-4 transition hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-sm">
                <item.icon className="size-4 text-accent" aria-hidden="true" />
                <span className="mt-3 text-sm font-semibold text-ink group-hover:text-accent">{item.label}</span>
                <span className="mt-1 text-xs text-muted">{item.note}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </main>
  );
}
