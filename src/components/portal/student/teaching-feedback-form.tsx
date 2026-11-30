"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Select, Textarea } from "@/components/ui";
import { Alert } from "@/components/ui";
import { FormError, mergedErrors } from "@/components/auth/form-helpers";
import { apiSend } from "@/lib/client/api";
import type { MentorOption } from "@/lib/client/student";
import { useSubmit } from "@/lib/client/use-submit";

const RATINGS: { key: "clarity" | "engagement" | "support" | "fairness"; label: string }[] = [
  { key: "clarity", label: "Explains clearly" },
  { key: "engagement", label: "Keeps the class engaged" },
  { key: "support", label: "Supports students" },
  { key: "fairness", label: "Treats everyone fairly" },
];

const SCALE = [
  { value: 1, label: "Poor" },
  { value: 2, label: "Below average" },
  { value: 3, label: "Average" },
  { value: 4, label: "Good" },
  { value: 5, label: "Excellent" },
];

/** The last six months, newest first, as `YYYY-MM` values with readable labels. */
export function recentMonths(count = 6, now = new Date()): { value: string; label: string }[] {
  const formatter = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - index, 1));
    return { value: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`, label: formatter.format(date) };
  });
}

/** Feedback about a mentor's teaching for one month. */
export function TeachingFeedbackForm({ mentors }: { mentors: MentorOption[] }) {
  const router = useRouter();
  const [mentorId, setMentorId] = useState("");
  const [period, setPeriod] = useState(recentMonths(1)[0]?.value ?? "");
  const [ratings, setRatings] = useState<Record<string, string>>({});
  const [comment, setComment] = useState("");
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});

  const { submit, pending, error, status } = useSubmit(() =>
    apiSend("/api/student/feedback/teaching", "POST", {
      mentorId,
      period,
      ratings: Object.fromEntries(RATINGS.map(({ key }) => [key, Number(ratings[key])])),
      ...(comment.trim() ? { comment: comment.trim() } : {}),
    }),
    { onSuccess: () => router.refresh() }
  );

  const validate = () => {
    const problems: Record<string, string> = {};
    if (!mentorId) problems.mentorId = "Choose the mentor you are rating.";
    for (const { key, label } of RATINGS) if (!ratings[key]) problems[key] = `Choose a rating for “${label}”.`;
    setClientErrors(problems);
    return Object.keys(problems).length === 0;
  };

  const errors = mergedErrors(clientErrors, error);

  if (status === "success") {
    return (
      <Alert variant="success" title="Thank you">
        <p>Your feedback was recorded.</p>
      </Alert>
    );
  }

  if (mentors.length === 0) {
    return <p className="text-sm text-muted">Your mentors appear here once your classes are scheduled.</p>;
  }

  return (
    <form
      className="flex flex-col gap-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (validate()) void submit();
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Mentor" required htmlFor="feedback-mentor" error={errors.mentorId}>
          <Select id="feedback-mentor" value={mentorId} onChange={(event) => setMentorId(event.target.value)} invalid={!!errors.mentorId}>
            <option value="">Choose a mentor</option>
            {mentors.map((mentor) => (
              <option key={mentor.id} value={mentor.id}>
                {mentor.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Month" required htmlFor="feedback-period">
          <Select id="feedback-period" value={period} onChange={(event) => setPeriod(event.target.value)}>
            {recentMonths().map((month) => (
              <option key={month.value} value={month.value}>
                {month.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <fieldset className="flex flex-col gap-4">
        <legend className="text-sm font-semibold text-ink">Ratings</legend>
        {RATINGS.map(({ key, label }) => (
          <fieldset key={key} className="flex flex-col gap-2" aria-describedby={errors[key] ? `rating-${key}-error` : undefined}>
            <legend className="text-sm font-medium text-ink">{label}</legend>
            <div className="flex flex-wrap gap-2" role="radiogroup">
              {SCALE.map((point) => {
                const id = `rating-${key}-${point.value}`;
                return (
                  <label
                    key={point.value}
                    htmlFor={id}
                    className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm text-ink transition-colors hover:border-ink-300 has-checked:border-red has-checked:bg-red-50"
                  >
                    <input
                      id={id}
                      type="radio"
                      name={`rating-${key}`}
                      value={point.value}
                      checked={ratings[key] === String(point.value)}
                      onChange={() => setRatings((current) => ({ ...current, [key]: String(point.value) }))}
                      className="size-4 accent-red"
                    />
                    <span className="font-semibold tabular-nums">{point.value}</span>
                    <span className="sr-only">{point.label}</span>
                  </label>
                );
              })}
            </div>
            <p className="text-xs text-muted">1 = Poor, 5 = Excellent</p>
            {errors[key] && (
              <p id={`rating-${key}-error`} className="text-sm font-medium text-red-700">
                {errors[key]}
              </p>
            )}
          </fieldset>
        ))}
      </fieldset>

      <Field label="Anything else?" htmlFor="feedback-comment" hint="What worked, what could be better. Keep it specific and respectful.">
        <Textarea id="feedback-comment" rows={4} maxLength={2000} value={comment} onChange={(event) => setComment(event.target.value)} />
      </Field>

      <FormError error={error} />
      <div>
        <Button type="submit" loading={pending}>
          Send feedback
        </Button>
      </div>
    </form>
  );
}
