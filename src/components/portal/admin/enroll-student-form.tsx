"use client";

// Admin enrollment desk: find the student by typing, see the fee, review, then create.
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Search, UserRound } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/components/ui/cn";
import { apiSend, errorMessage } from "@/lib/client/api";
import { formatMoney, formatDate } from "@/lib/client/format";

export type EnrollCourse = { id: string; title: string; code: string; price: string; currency: string; status: string };
type Student = { id: string; firstName: string; lastName: string; email: string; division?: { code: string } | null; status?: string };

export interface EnrollStudentFormProps {
  courses: EnrollCourse[];
  onCreated?: () => void;
}

export function EnrollStudentForm({ courses, onCreated }: EnrollStudentFormProps) {
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Student[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [student, setStudent] = useState<Student | null>(null);
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [step, setStep] = useState<"pick" | "review">("pick");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<{ student: string; course: string } | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const course = courses.find((row) => row.id === courseId) ?? null;
  const paid = course ? Number(course.price) > 0 : false;

  useEffect(() => {
    if (student) return;
    const term = query.trim();
    if (term.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(`/api/admin/users?role=STUDENT&q=${encodeURIComponent(term)}&pageSize=8`, {
          headers: { accept: "application/json" },
        });
        const payload = await response.json().catch(() => null);
        const rows: Student[] = Array.isArray(payload) ? payload : (payload?.data ?? []);
        setResults(rows);
        setOpen(true);
        setHighlight(0);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, student]);

  useEffect(() => {
    const onDown = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  function choose(row: Student) {
    setStudent(row);
    setQuery(`${row.firstName} ${row.lastName} · ${row.email}`);
    setOpen(false);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setHighlight((value) => Math.min(value + 1, Math.max(0, results.length - 1)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((value) => Math.max(0, value - 1));
    } else if (event.key === "Enter" && open && results[highlight]) {
      event.preventDefault();
      choose(results[highlight]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  async function submit() {
    if (!student || !course) return;
    setSaving(true);
    setError(null);
    try {
      await apiSend("/api/enrollments", "POST", { studentId: student.id, courseId: course.id });
      setCreated({ student: `${student.firstName} ${student.lastName}`, course: course.title });
      onCreated?.();
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  if (created) {
    return (
      <div role="status" className="rounded-card border border-accent/30 bg-accent-soft/60 p-5">
        <p className="flex items-center gap-2 font-semibold text-ink">
          <Check className="size-4 text-accent" aria-hidden /> Enrollment created
        </p>
        <p className="mt-1 text-sm text-ink-600">
          {created.student} is now in {created.course}.{" "}
          {paid ? "The seat stays payment-pending until a manual payment is verified on the Payments page." : "The course is free, so access is open now."}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => { setCreated(null); setStudent(null); setQuery(""); setStep("pick"); }}>
            Enroll another student
          </Button>
          <a href="/admin/payments" className="inline-flex min-h-9 items-center rounded-full px-4 text-sm font-semibold text-accent underline-offset-4 hover:underline">
            Go to payments
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Student typeahead */}
        <div ref={boxRef} className="relative">
          <label htmlFor={`${listId}-student`} className="mb-1.5 block text-sm font-medium text-ink">
            Student
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              id={`${listId}-student`}
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={open && results[highlight] ? `${listId}-${results[highlight].id}` : undefined}
              autoComplete="off"
              className="h-11 w-full rounded-control border border-line bg-white pr-3 pl-9 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2"
              placeholder="Type a name or email…"
              value={query}
              readOnly={Boolean(student)}
              onChange={(event) => {
                setStudent(null);
                setQuery(event.target.value);
              }}
              onFocus={() => results.length > 0 && setOpen(true)}
              onKeyDown={onKeyDown}
            />
          </div>
          {student && (
            <button type="button" onClick={() => { setStudent(null); setQuery(""); }} className="mt-1.5 text-xs font-medium text-accent underline-offset-4 hover:underline">
              Choose a different student
            </button>
          )}
          {!student && (
            <p className="mt-1.5 text-xs text-muted" aria-live="polite">
              {searching ? "Searching…" : query.trim().length >= 2 && results.length === 0 ? "No student matches that name or email." : "Two letters is enough to search."}
            </p>
          )}
          {open && results.length > 0 && (
            <ul
              id={listId}
              role="listbox"
              aria-label="Students"
              className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-card border border-line bg-white py-1 shadow-soft"
            >
              {results.map((row, index) => (
                <li
                  key={row.id}
                  id={`${listId}-${row.id}`}
                  role="option"
                  aria-selected={index === highlight}
                  onMouseEnter={() => setHighlight(index)}
                  onClick={() => choose(row)}
                  className={cn("cursor-pointer px-3 py-2 text-sm", index === highlight ? "bg-accent-soft text-ink" : "text-ink-700")}
                >
                  <span className="font-medium">
                    {row.firstName} {row.lastName}
                  </span>
                  <span className="block text-xs text-muted">
                    {row.email}
                    {row.division?.code ? ` · ${row.division.code}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Course */}
        <div>
          <label htmlFor={`${listId}-course`} className="mb-1.5 block text-sm font-medium text-ink">
            Course
          </label>
          <select
            id={`${listId}-course`}
            className="h-11 w-full rounded-control border border-line bg-white px-3 text-sm text-ink"
            value={courseId}
            onChange={(event) => setCourseId(event.target.value)}
          >
            {courses.map((row) => (
              <option key={row.id} value={row.id}>
                {row.code} — {row.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Fee preview: what this enrollment means for the student's balance. */}
      {course && (
        <div className="rounded-card border border-line bg-mist/50 p-4">
          <p className="desk-section-label">Fee preview</p>
          <dl className="mt-2 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted">Course fee</dt>
              <dd className="desk-figure mt-0.5 font-semibold text-ink">{paid ? formatMoney(course.price, course.currency) : "Free"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">On enrolling</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {paid ? `Balance of ${formatMoney(course.price, course.currency)} due` : "No payment needed"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Status after saving</dt>
              <dd className="mt-0.5 font-medium text-ink">{paid ? "Payment pending" : "Active immediately"}</dd>
            </div>
          </dl>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}

      {step === "pick" ? (
        <div>
          <Button disabled={!student || !course} onClick={() => setStep("review")}>
            Review enrollment
          </Button>
        </div>
      ) : (
        <div className="rounded-card border border-ink-200 bg-white p-4">
          <h3 className="font-semibold text-ink">Check before you create</h3>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted">Student</dt>
              <dd className="mt-0.5 flex items-center gap-2 font-medium text-ink">
                <UserRound className="size-4 text-muted" aria-hidden />
                {student ? `${student.firstName} ${student.lastName}` : "—"}
                <span className="text-xs font-normal text-muted">{student?.email}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Course</dt>
              <dd className="mt-0.5 font-medium text-ink">{course ? `${course.code} — ${course.title}` : "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Fee</dt>
              <dd className="desk-figure mt-0.5 font-medium text-ink">{course ? (paid ? formatMoney(course.price, course.currency) : "Free") : "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Starts</dt>
              <dd className="mt-0.5 font-medium text-ink">Today, {formatDate(new Date().toISOString())}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs leading-5 text-muted">
            {paid
              ? "A payment record is created as AWAITING_PAYMENT. The student sees it under Payments and can attach a transfer slip."
              : "The enrollment activates immediately and the student is notified."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button loading={saving} onClick={submit}>
              Create enrollment
            </Button>
            <Button variant="ghost" leftIcon={<ArrowLeft />} onClick={() => setStep("pick")} disabled={saving}>
              Back
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
