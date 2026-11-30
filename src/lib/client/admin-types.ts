// Shared admin portal types and option lists (kept out of route files: pages may not export extra values).
export type AdminCourse = {
  id: string; code: string; slug: string; title: string; level: string; status: string;
  price: string; currency: string; language: string; durationWeeks: number | null;
  crossDivisionEligible: boolean;
  division: { id: string; code: string; name: string };
  _count?: { enrollments: number; batches: number; modules: number };
};

export const LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED", "PROFESSIONAL"].map((l) => ({ value: l, label: l }));

export type Person = { id: string; firstName: string; lastName: string; email?: string };
