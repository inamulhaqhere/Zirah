import { Quote } from "lucide-react";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Badge, Card, CardBody, CardHeader, EmptyState } from "@/components/ui";
import { ActionButton, JsonForm } from "@/components/portal/actions";
import { listTestimonials } from "@/lib/services/testimonials";

const DIVISION_OPTIONS = [
  { value: "NATIONAL", label: "National" },
  { value: "INTERNATIONAL", label: "International" },
];

export default async function TestimonialsPage() {
  await requireAdminPage("/admin/testimonials");
  const testimonials = await listTestimonials();
  const published = testimonials.filter((item) => item.isPublished).length;

  return (
    <PortalPage
      title="Testimonials"
      description="Quotes from students and alumni, shown on the public home page while they are published. Add one whenever a batch finishes."
    >
      <Card className="mb-6">
        <CardHeader
          as="h2"
          title="Add a testimonial"
          description="Use the person's own words with their permission. Nothing is invented: what you type here is exactly what the public sees."
        />
        <CardBody>
          <JsonForm
            path="/api/admin/testimonials"
            submitLabel="Add testimonial"
            successText="Testimonial added."
            fields={[
              { name: "quote", label: "Quote", type: "textarea", required: true, help: "Verbatim, up to 1200 characters." },
              { name: "name", label: "Name as credited", required: true },
              { name: "programme", label: "Programme", required: true, help: "As it appears in the public catalogue." },
              { name: "division", label: "Division", type: "select", options: DIVISION_OPTIONS },
              { name: "outcome", label: "What they do now", help: "Only if confirmed, e.g. SOC analyst at a named employer." },
              { name: "sortOrder", label: "Position", type: "number", defaultValue: 0, help: "Lowest shows first." },
              { name: "isPublished", label: "Publish on the home page now", type: "checkbox" },
            ]}
          />
        </CardBody>
      </Card>

      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="font-display text-xl text-text">All testimonials</h2>
        <p className="text-sm text-muted tabular-nums">
          {published} published of {testimonials.length}
        </p>
      </div>

      {testimonials.length === 0 ? (
        <EmptyState
          title="No testimonials yet"
          description="Add the first one above after a batch finishes and the student agrees to be quoted."
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {testimonials.map((item) => (
            <li key={item.id}>
              <Card>
                <CardBody>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Quote aria-hidden className="size-4 shrink-0 text-accent" strokeWidth={2} />
                        <p className="font-semibold text-text">{item.name}</p>
                        <Badge variant={item.isPublished ? "green" : "amber"}>
                          {item.isPublished ? "PUBLISHED" : "DRAFT"}
                        </Badge>
                      </div>
                      <p className="mt-2 max-w-[70ch] text-sm leading-relaxed text-muted">“{item.quote}”</p>
                      <p className="mt-2 text-xs text-muted">
                        {[item.programme, item.division ? item.division.toLowerCase() : null, item.outcome]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-start gap-2">
                      <ActionButton
                        path={`/api/admin/testimonials/${item.id}`}
                        method="PATCH"
                        body={{ isPublished: !item.isPublished }}
                        label={item.isPublished ? "Unpublish" : "Publish"}
                        variant="outline"
                        size="sm"
                      />
                      <ActionButton
                        path={`/api/admin/testimonials/${item.id}`}
                        method="DELETE"
                        label="Delete"
                        variant="danger"
                        size="sm"
                        confirm={`Delete the testimonial from ${item.name}? This cannot be undone.`}
                      />
                    </div>
                  </div>
                  <details className="mt-4">
                    <summary className="cursor-pointer text-sm font-medium text-muted hover:text-text">Edit quote</summary>
                    <div className="mt-3">
                      <JsonForm
                        path={`/api/admin/testimonials/${item.id}`}
                        method="PATCH"
                        submitLabel="Save changes"
                        successText="Testimonial updated."
                        fields={[
                          { name: "quote", label: "Quote", type: "textarea", required: true, defaultValue: item.quote },
                          { name: "name", label: "Name as credited", required: true, defaultValue: item.name },
                          { name: "programme", label: "Programme", required: true, defaultValue: item.programme },
                          { name: "division", label: "Division", type: "select", options: DIVISION_OPTIONS, defaultValue: item.division ?? "" },
                          { name: "outcome", label: "What they do now", defaultValue: item.outcome ?? "" },
                          { name: "sortOrder", label: "Position", type: "number", defaultValue: item.sortOrder },
                        ]}
                      />
                    </div>
                  </details>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </PortalPage>
  );
}
