import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenText, PenLine, Plus } from "lucide-react";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import {
  Badge,
  ButtonLink,
  Card,
  CardBody,
  EmptyState,
  FilterTabs,
  PaginationLinks,
  PortalPage,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/ui";
import { listTutorials } from "@/lib/services/tutorials";
import { formatDate } from "@/lib/client/format";

export const metadata: Metadata = { title: "Tutorials · Admin" };

type SearchParams = Promise<{ status?: string; q?: string; page?: string }>;

export default async function AdminTutorialsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPage("/admin/blog");
  const params = await searchParams;
  const status = params.status === "DRAFT" || params.status === "PUBLISHED" ? params.status : "";
  const q = params.q?.trim() ?? "";
  const page = Math.max(1, Number(params.page ?? "1") || 1);
  const { rows, total, pageSize } = await listTutorials({ status: status || undefined, q: q || undefined, page });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  const hrefFor = (patch: Record<string, string | number | undefined>) => {
    const next = new URLSearchParams();
    const merged = { status, q, page, ...patch };
    if (merged.status) next.set("status", String(merged.status));
    if (merged.q) next.set("q", String(merged.q));
    if (merged.page && Number(merged.page) > 1) next.set("page", String(merged.page));
    const query = next.toString();
    return query ? `/admin/blog?${query}` : "/admin/blog";
  };

  return (
    <PortalPage
      title="Tutorials"
      description="Write and publish guides for the public site. Drafts stay private until you publish them."
      actions={
        <ButtonLink href="/admin/blog/new" leftIcon={<Plus className="size-4" />}>
          New tutorial
        </ButtonLink>
      }
      breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Tutorials" }]}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          label="Filter by status"
          active={status}
          href={(value) => hrefFor({ status: value, page: 1 })}
          items={[
            { value: "", label: "All" },
            { value: "PUBLISHED", label: "Published" },
            { value: "DRAFT", label: "Drafts" },
          ]}
        />
        <form action="/admin/blog" className="flex w-full gap-2 sm:w-72">
          {status ? <input type="hidden" name="status" value={status} /> : null}
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search title or slug"
            aria-label="Search tutorials"
            className="min-h-11 w-full rounded-sm border border-border bg-surface px-3 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          />
        </form>
      </div>

      <Card className="mt-4">
        <CardBody className="p-0">
          {rows.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={BookOpenText}
                title={q || status ? "No tutorials match that filter" : "No tutorials yet"}
                description={
                  q || status
                    ? "Clear the search or switch back to All to see every tutorial."
                    : "Publish your first guide — a walkthrough with code and screenshots — and it appears on /tutorials as soon as you hit publish."
                }
                action={
                  q || status ? (
                    <ButtonLink href="/admin/blog" variant="secondary">
                      Clear filters
                    </ButtonLink>
                  ) : (
                    <ButtonLink href="/admin/blog/new" leftIcon={<PenLine className="size-4" />}>
                      Write the first tutorial
                    </ButtonLink>
                  )
                }
              />
            </div>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Title</TH>
                  <TH>Status</TH>
                  <TH className="hidden md:table-cell">Tags</TH>
                  <TH className="hidden lg:table-cell">Updated</TH>
                  <TH className="text-right">Open</TH>
                </TR>
              </THead>
              <TBody>
                {rows.map((row) => (
                  <TR key={row.id}>
                    <TD>
                      <Link href={`/admin/blog/${row.id}`} className="font-medium text-text hover:text-accent">
                        {row.title}
                      </Link>
                      <p className="mt-0.5 line-clamp-1 text-xs text-muted">/{row.slug}</p>
                    </TD>
                    <TD>
                      <Badge variant={row.status === "PUBLISHED" ? "green" : "neutral"}>
                        {row.status === "PUBLISHED" ? "Published" : "Draft"}
                      </Badge>
                    </TD>
                    <TD className="hidden md:table-cell">
                      {row.tags.length === 0 ? <span className="text-xs text-muted">—</span> : (
                        <span className="flex flex-wrap gap-1">
                          {row.tags.slice(0, 3).map((tag) => (
                            <Badge key={tag} variant="neutral" size="sm">{tag}</Badge>
                          ))}
                        </span>
                      )}
                    </TD>
                    <TD className="hidden lg:table-cell tabular-nums text-muted">{formatDate(row.updatedAt)}</TD>
                    <TD className="text-right">
                      <Link href={`/admin/blog/${row.id}`} className="text-sm font-medium text-accent hover:underline">
                        Edit
                      </Link>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardBody>
      </Card>

      {pageCount > 1 ? (
        <PaginationLinks page={page} pageCount={pageCount} total={total} pageSize={pageSize} href={(p) => hrefFor({ page: p })} className="mt-4" />
      ) : null}
    </PortalPage>
  );
}
