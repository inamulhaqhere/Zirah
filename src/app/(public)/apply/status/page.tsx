import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Container, Eyebrow } from "@/components/public/section";
import { Breadcrumbs } from "@/components/public/breadcrumbs";
import { StatusLookup } from "@/components/public/status-lookup";

export const instant = false;

export const metadata: Metadata = pageMetadata({
  title: "Track your application",
  description:
    "Check the status of your ZIRAH Academy application with your reference number and the email you applied with. No account needed.",
  path: "/apply/status",
});

export default function ApplicationStatusPage() {
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
      <section className="desk-hero py-14 lg:py-20">
        <Container>
          <Breadcrumbs items={[{ label: "Apply", href: "/apply" }, { label: "Status" }]} />
          <Eyebrow>Admissions</Eyebrow>
          <h1 className="mt-4 max-w-2xl font-display text-4xl leading-[1.1] tracking-tight text-text lg:text-5xl">
            Where your application stands
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
            Enter your reference (it starts with <span className="font-mono text-text">ZA-</span>) and the email you applied
            with. We show the same status the admissions team sees.
          </p>
        </Container>
      </section>
      <section className="pb-16 pt-8 lg:pb-24">
        <Container>
          <StatusLookup />
        </Container>
      </section>
    </main>
  );
}
