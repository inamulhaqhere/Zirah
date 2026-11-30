import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MessagesSquare, Presentation, Users } from "lucide-react";
import { Container, Eyebrow } from "./section";

const HABITS = ["Share knowledge", "Collaborate", "Grow together"];

/** Home community band: learning with others, next to the instructor photograph. */
export function CommunityBand() {
  return (
    <section aria-labelledby="home-community-title" className="bg-mist py-20 lg:py-28">
      <Container>
        <div className="grid overflow-hidden rounded-panel border border-line bg-white shadow-soft lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          <div className="relative p-7 sm:p-10 lg:p-12">
            {/* Red corner mark, as in the brand reference. */}
            <span aria-hidden className="absolute top-0 left-0 h-1.5 w-24 bg-red" />
            <Eyebrow>JOIN THE ZIRAH COMMUNITY</Eyebrow>
            <h2 id="home-community-title" className="mt-4">
              Learn. Collaborate.
              <br />
              <span className="text-red">Grow Together.</span>
            </h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">
              Sessions are shared, not solitary: you ask, practise and improve alongside mentors and peers.
            </p>

            <ul className="mt-8 flex flex-wrap gap-2.5">
              {HABITS.map((habit) => (
                <li key={habit} className="rounded-full border border-line bg-mist px-3.5 py-1.5 text-sm font-medium text-ink-700">
                  {habit}
                </li>
              ))}
            </ul>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                href="/register"
                className="group inline-flex items-center gap-2 rounded-full border border-ink px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-white"
              >
                Join Our Community
                <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transform-none" strokeWidth={1.75} aria-hidden />
              </Link>
              <Link href="/approach" className="rounded-full text-sm font-semibold text-ink-700 underline decoration-red decoration-2 underline-offset-[6px] hover:text-red">
                How sessions run
              </Link>
            </div>

            <ul className="mt-10 grid gap-4 border-t border-line pt-6 sm:grid-cols-3">
              <li className="flex items-center gap-2.5 text-sm font-medium text-ink-700">
                <Presentation className="size-4 shrink-0 text-red-700" strokeWidth={1.75} aria-hidden />
                Mentor-led sessions
              </li>
              <li className="flex items-center gap-2.5 text-sm font-medium text-ink-700">
                <MessagesSquare className="size-4 shrink-0 text-red-700" strokeWidth={1.75} aria-hidden />
                Questions and feedback
              </li>
              <li className="flex items-center gap-2.5 text-sm font-medium text-ink-700">
                <Users className="size-4 shrink-0 text-red-700" strokeWidth={1.75} aria-hidden />
                Peers in your batch
              </li>
            </ul>
          </div>

          <div className="relative min-h-72 lg:min-h-full">
            <Image
              src="/images/instructor-session.jpg"
              alt="A mentor leading a session in front of a class at Zirah Academy"
              fill
              sizes="(min-width: 1024px) 55vw, 100vw"
              className="object-cover"
            />
          </div>
        </div>
      </Container>
    </section>
  );
}
