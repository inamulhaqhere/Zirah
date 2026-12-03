import { Container } from "@/components/public/section";

/** Public pages stream in; this keeps the layout steady while data loads. */
export default function PublicLoading() {
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none" aria-busy="true" aria-label="Loading page">
      <section className="bg-mist py-16 lg:py-20">
        <Container>
          <div className="h-3 w-28 animate-pulse rounded bg-line" />
          <div className="mt-5 h-10 w-2/3 max-w-md animate-pulse rounded bg-line" />
          <div className="mt-4 h-4 w-full max-w-xl animate-pulse rounded bg-line" />
        </Container>
      </section>
      <section className="py-12 lg:py-16">
        <Container>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-56 animate-pulse rounded-2xl border border-line bg-white" />
            ))}
          </div>
        </Container>
      </section>
    </main>
  );
}
