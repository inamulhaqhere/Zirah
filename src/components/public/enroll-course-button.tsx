"use client";

// Enrolls a signed-in student from the public course page, then sends them to
// the next real step: the payment page for a paid course, the course itself for
// a free one.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui";
import { apiFetch, errorMessage } from "@/lib/client/api";


interface EnrollResponse {
  id?: string;
  status?: string;
}

export function EnrollCourseButton({
  courseId,
  paid,
  label,
  crossDivision = false,
}: {
  courseId: string;
  paid: boolean;
  label: string;
  crossDivision?: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requested, setRequested] = useState(false);
  const [evidence, setEvidence] = useState("");

  async function enroll() {
    setError(null);
    if (crossDivision && evidence.trim().length < 20) {
      setError("Describe your language readiness in at least 20 characters so the academic team can review your request.");
      return;
    }
    setPending(true);
    try {
      const result = await apiFetch<EnrollResponse>("/api/student/enroll", {
        method: "POST",
        body: { courseId, ...(crossDivision ? { languageEvidence: evidence.trim() } : {}) },
      });
      if (result.status === "PENDING_REVIEW") {
        setRequested(true);
        return;
      }
      router.push(paid ? "/portal/student/payments" : `/portal/student/courses/${courseId}`);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  if (requested) {
    return (
      <div className="flex flex-col gap-2">
        <p role="status" className="rounded-card border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Your cross-division request was sent. The academic team reviews it before your seat is confirmed.
        </p>
        <Link href="/portal/student/discover" className="text-sm font-medium text-brand underline-offset-4 hover:underline">
          Track it in Discover
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {crossDivision && (
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Language readiness</span>
          <textarea
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
            rows={3}
            placeholder="Describe your proficiency in this course's language, e.g. IELTS band, prior study or work in that language."
            className="rounded-card border border-line bg-white px-3 py-2 text-sm"
          />
          <span className="text-xs text-muted">
            This course is in another division, so the academic team reviews your request first.
          </span>
        </label>
      )}
      <Button size="lg" className="w-full sm:w-auto" loading={pending} loadingText="Enrolling" onClick={enroll}>
        {label}
      </Button>
      {error && (
        <p role="alert" className="max-w-md rounded-card border border-red/30 bg-red-50 px-4 py-3 text-sm text-red">
          {error}{" "}
          <Link href="/portal/student/discover" className="font-medium underline underline-offset-4">
            Try from Discover
          </Link>
        </p>
      )}
    </div>
  );
}
