import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { BadgeCheck, ShieldAlert, ShieldQuestion, ShieldX } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { Container, Eyebrow } from "@/components/public/section";
import { findCertificate } from "@/lib/services/certificates";
import { formatDate } from "@/lib/client/format";

// The answer depends on ?code= and the certificate register, so the route blocks
// on the request instead of prerendering a static shell.
export const instant = false;

export const metadata: Metadata = pageMetadata({
  title: "Verify a certificate",
  description: "Check that a Zirah Academy certificate is genuine. Enter the certificate ID printed on the document.",
  path: "/verify",
});

type Params = Promise<{ code?: string }>;

type Certificate = NonNullable<Awaited<ReturnType<typeof findCertificate>>>;

type Lookup = { state: "idle" } | { state: "found"; certificate: Certificate } | { state: "missing" | "unavailable" };

async function lookup(raw: string | undefined): Promise<Lookup> {
  const code = raw?.trim();
  if (!code) return { state: "idle" };
  try {
    const certificate = await findCertificate(code);
    return certificate ? { state: "found", certificate } : { state: "missing" };
  } catch {
    return { state: "unavailable" };
  }
}

export default async function VerifyPage({ searchParams }: { searchParams: Params }) {
  const { code } = await searchParams;
  const result = await lookup(code);
  const submitted = typeof code === "string" && code.trim().length > 0;

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 pt-10 outline-none">
      <section className="bg-mist pb-14 pt-8">
        <Container>
          <div className="mx-auto max-w-2xl text-center">
            <Eyebrow className="justify-center">Certificate verification</Eyebrow>
            <h1 className="mt-4 text-balance text-3xl font-semibold leading-tight text-ink sm:text-4xl">
              Confirm a Zirah Academy certificate
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted">
              Every certificate carries an ID in the form <span className="font-semibold text-ink">ZA-2026-1A2B3C4D</span>,
              printed under the student&apos;s name. Enter it below to confirm the holder, the course and whether the
              certificate is still valid.
            </p>
          </div>

          <form action="/verify" method="get" className="mx-auto mt-8 flex max-w-xl flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="code" className="mb-1.5 block text-sm font-semibold text-ink">
                Certificate ID
              </label>
              <Input
                id="code"
                name="code"
                defaultValue={typeof code === "string" ? code.toUpperCase() : ""}
                placeholder="ZA-2026-1A2B3C4D"
                autoComplete="off"
                spellCheck={false}
                aria-describedby="code-help"
                aria-invalid={result.state === "missing" ? true : undefined}
                className="h-12 font-mono tracking-wide"
              />
            </div>
            <Button type="submit" size="lg" className="shrink-0">
              Verify
            </Button>
          </form>
          <p id="code-help" className="mx-auto mt-2 max-w-xl text-sm text-muted">
            Case does not matter. The check only reveals what is printed on the certificate itself.
          </p>

          <div className="mx-auto mt-8 max-w-xl" aria-live="polite">
            {result.state === "found" && <CertificateResult certificate={result.certificate} />}
            {result.state === "missing" && (
              <Notice
                tone="danger"
                icon={<ShieldX className="size-5" aria-hidden />}
                title="No certificate matches this ID"
                body="Check the ID against the printed certificate; rows are often misread as letters. If it still does not match, the document was not issued by Zirah Academy."
              />
            )}
            {result.state === "unavailable" && (
              <Notice
                tone="warning"
                icon={<ShieldAlert className="size-5" aria-hidden />}
                title="Verification is temporarily unavailable"
                body="The certificate register could not be read just now. Please try again in a few minutes."
              />
            )}
            {submitted && result.state === "idle" && (
              <Notice
                tone="neutral"
                icon={<ShieldQuestion className="size-5" aria-hidden />}
                title="Enter a certificate ID"
                body="Type the ID printed under the student’s name to run a check."
              />
            )}
          </div>
        </Container>
      </section>

      <section className="py-14">
        <Container>
          <div className="mx-auto grid max-w-3xl gap-8 sm:grid-cols-3">
            <Fact title="What is checked" body="The certificate record held by the Academy: holder, course, division, issue date and status." />
            <Fact title="What is not shown" body="Contact details, grades, payments and any other academic record stay private." />
            <Fact title="Batches and employers" body="Share this page with a link to the certificate instead of sending a scan — it is always current." />
          </div>
          <p className="mx-auto mt-10 max-w-3xl text-sm text-muted">
            Something looks wrong, or a certificate appears revoked?{" "}
            <Link href="/contact" className="rounded font-semibold text-red-700 underline-offset-4 hover:text-red hover:underline">
              Contact the Academy
            </Link>
            .
          </p>
        </Container>
      </section>
    </main>
  );
}

function CertificateResult({ certificate }: { certificate: Certificate }) {
  const valid = certificate.valid;
  return (
    <div
      className={`rounded-card border bg-white p-6 shadow-card ${valid ? "border-emerald-200" : "border-amber-200"}`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full ${
            valid ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
          }`}
        >
          {valid ? <BadgeCheck className="size-6" aria-hidden /> : <ShieldAlert className="size-6" aria-hidden />}
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-ink">
            {valid ? "This certificate is valid" : "This certificate is no longer valid"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {valid
              ? "The ID matches an active certificate issued by Zirah Academy."
              : "The ID exists in our register, but the certificate was revoked or superseded."}
          </p>
        </div>
      </div>

      <dl className="mt-6 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
        <Row label="Certificate ID">
          <span className="font-mono tracking-wide">{certificate.certificateId}</span>
        </Row>
        <Row label="Status">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
              valid ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"
            }`}
          >
            {certificate.status.replace(/_/g, " ")}
          </span>
        </Row>
        <Row label="Awarded to">
          <span className="font-semibold text-ink">{certificate.studentName}</span>
        </Row>
        <Row label="Course">{certificate.courseTitle}</Row>
        <Row label="Division">{certificate.division}</Row>
        <Row label="Issued on">{formatDate(certificate.issueDate)}</Row>
      </dl>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{label}</dt>
      <dd className="mt-1 text-ink">{children}</dd>
    </div>
  );
}

const TONES = {
  danger: "border-red-200 bg-red-50 text-red-900",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  neutral: "border-line bg-white text-ink",
} as const;

function Notice({
  tone,
  icon,
  title,
  body,
}: {
  tone: keyof typeof TONES;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className={`flex items-start gap-3 rounded-card border p-5 ${TONES[tone]}`} role={tone === "danger" ? "alert" : undefined}>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed opacity-90">{body}</p>
      </div>
    </div>
  );
}

function Fact({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
    </div>
  );
}
