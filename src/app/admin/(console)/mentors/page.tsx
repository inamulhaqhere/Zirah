import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage } from "@/components/ui";
import { DataTable, PageLoadError } from "@/components/portal";
import { load } from "@/lib/client/server";

type MentorRow = {
  id: string; firstName: string; lastName: string; email: string; divisionName: string | null;
  courses: number; students: number;
  sessions: { scheduled: number; live: number; ended: number; cancelled: number; missed: number };
  teachingConsistencyPct: number | null; avgSessionsPerWeek: number | null;
  grading: { pending: number; graded: number; avgTurnaroundHours: number | null; withFeedbackPct: number | null };
  attendanceMarkedPct: number | null;
  studentFeedback: { responses: number; overall: number | null };
};

const show = (value: number | null, suffix = "") => (value === null || value === undefined ? "—" : `${value}${suffix}`);

export default async function MentorsPage() {
  await requireAdminPage("/admin/mentors");
  const loaded = await load<{ data: MentorRow[]; total: number }>("/api/admin/reports/mentors");
  if (!loaded.ok) return <PageLoadError title="Mentors" error={loaded.error} />;
  const rows = loaded.data.data;
  return (
    <PortalPage title="Mentor Performance" description="Teaching consistency, grading turnaround and student ratings, computed from live records.">
      <DataTable<MentorRow>
        caption="Mentor performance"
        rows={rows}
        rowKey={(m) => m.id}
        empty={{ title: "No mentors yet", description: "Invite mentors from Staff & Invitations." }}
        columns={[
          { key: "name", header: "Mentor", cell: (m) => <span className="font-medium text-ink">{m.firstName} {m.lastName}<span className="block text-xs font-normal text-muted">{m.divisionName ?? "—"}</span></span> },
          { key: "load", header: "Courses / Students", cell: (m) => `${m.courses} / ${m.students}` },
          { key: "sessions", header: "Sessions", cell: (m) => `${m.sessions.ended} held · ${m.sessions.missed} missed · ${m.sessions.live} live` },
          { key: "consistency", header: "Consistency", cell: (m) => show(m.teachingConsistencyPct, "%") },
          { key: "grading", header: "Grading", cell: (m) => `${m.grading.graded} graded · ${m.grading.pending} pending · ${show(m.grading.avgTurnaroundHours, "h avg")}` },
          { key: "rating", header: "Student rating", cell: (m) => `${show(m.studentFeedback.overall)} / 5 (${m.studentFeedback.responses})` },
        ]}
      />
    </PortalPage>
  );
}
