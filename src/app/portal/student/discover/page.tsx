import type { Metadata } from "next";
import { Compass } from "lucide-react";
import { PortalPage, Card, CardBody, Badge, EmptyState } from "@/components/ui";
import { ActionButton, JsonForm } from "@/components/portal/actions";
import { apiGet } from "@/lib/client/server";
import { formatMoney } from "@/lib/client/format";

export const metadata: Metadata = { title: "Discover" };

type DiscoverCourse = {
  id: string; code: string; title: string; shortDescription: string | null; level: string;
  price: string | null; currency: string | null; durationWeeks: number | null;
  eligible: boolean; sameDivision: boolean; reason: string | null;
  enrollmentStatus: string | null;
};

export default async function DiscoverPage() {
  const courses = await apiGet<DiscoverCourse[]>("/api/student/discover");
  return (
    <PortalPage title="Discover" description="Published programs. Enroll directly in your division, or request a cross-division seat.">
      {courses.length === 0 ? (
        <EmptyState icon={Compass} title="No courses published yet" description="New programs appear here as soon as they go live." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {courses.map((course) => (
            <li key={course.id}>
              <Card className="h-full">
                <CardBody className="flex h-full flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-xs font-semibold tracking-wide text-muted">{course.code}</span>
                    <Badge variant="neutral">{course.level}</Badge>
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-semibold text-ink">{course.title}</h2>
                    {course.shortDescription ? <p className="mt-1 text-sm text-muted">{course.shortDescription}</p> : null}
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <div><dt className="text-xs text-muted">Fee</dt><dd className="font-medium text-ink">{course.price ? formatMoney(course.price, course.currency ?? "PKR") : "Free"}</dd></div>
                    <div><dt className="text-xs text-muted">Duration</dt><dd className="font-medium text-ink">{course.durationWeeks ? `${course.durationWeeks} weeks` : "Flexible"}</dd></div>
                  </dl>
                  <div className="mt-auto">
                    {course.enrollmentStatus ? (
                      <Badge variant={course.enrollmentStatus === "ACTIVE" ? "green" : "amber"}>{course.enrollmentStatus.replace(/_/g, " ")}</Badge>
                    ) : !course.eligible ? (
                      <p className="text-xs text-muted">{course.reason ?? "Not open to you yet."}</p>
                    ) : course.sameDivision ? (
                      <ActionButton path="/api/student/enroll" body={{ courseId: course.id }} label="Enroll" size="sm" confirm="Enroll in this course?" />
                    ) : (
                      <details>
                        <summary className="cursor-pointer text-sm font-medium text-brand">Request cross-division seat</summary>
                        <div className="mt-3">
                          <JsonForm
                            path="/api/student/enroll"
                            submitLabel="Send request"
                            fields={[
                              { name: "courseId", label: "Course", defaultValue: course.id, required: true },
                              { name: "languageEvidence", label: "Language readiness", type: "textarea", required: true, help: "At least 20 characters so the academic team can review." },
                            ]}
                          />
                        </div>
                      </details>
                    )}
                  </div>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </PortalPage>
  );
}
