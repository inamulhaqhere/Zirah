import Link from "next/link";
import { ArrowRight, Megaphone } from "lucide-react";
import { Container } from "@/components/public/section";
import { listPublishedBlocks, type PageBlockRow } from "@/lib/services/site-content";

/** Admin-added blocks at the end of a public page. Nothing renders when there are none. */
export async function PageBlocks({ page }: { page: string }) {
  const blocks = await listPublishedBlocks(page);
  if (blocks.length === 0) return null;

  return (
    <section aria-label="More from ZIRAH Academy" className="border-t border-line bg-white py-14">
      <Container>
        <div className="mx-auto flex max-w-3xl flex-col gap-5">
          {blocks.map((block) => (
            <Block key={block.id} block={block} />
          ))}
        </div>
      </Container>
    </section>
  );
}

function Block({ block }: { block: PageBlockRow }) {
  if (block.kind === "HEADING") {
    return <h2 className="font-display text-2xl tracking-tight text-ink sm:text-3xl">{block.text}</h2>;
  }
  if (block.kind === "NOTICE") {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        <Megaphone className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p className="leading-relaxed">{block.text}</p>
      </div>
    );
  }
  if (block.kind === "CTA") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-mist px-5 py-4">
        <p className="font-medium text-ink">{block.text}</p>
        {block.href ? (
          <Link href={block.href} className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white transition hover:bg-ink/90">
            Continue <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    );
  }
  return <p className="text-base leading-relaxed text-muted">{block.text}</p>;
}
