import type { ReactNode } from "react";

// Line drawings for empty states. One stroke weight, one accent, no text, so a
// missing list reads as a designed pause rather than a failed load.
export type EmptyArtKind = "courses" | "payments" | "notifications" | "schedule" | "students" | "grading" | "alerts" | "labs" | "certificates" | "messages" | "default";

const scenes: Record<EmptyArtKind, ReactNode> = {
  courses: (
    <>
      <rect x="22" y="30" width="76" height="58" rx="6" />
      <path d="M22 44h76" />
      <path d="M36 58h30M36 70h44" />
      <circle cx="98" cy="66" r="16" fill="none" />
      <path d="M91 66l5 5 9-11" />
    </>
  ),
  payments: (
    <>
      <rect x="20" y="34" width="80" height="52" rx="7" />
      <path d="M20 50h80" />
      <path d="M34 68h22" />
      <circle cx="86" cy="68" r="10" />
      <path d="M86 63v10M83 66h6M83 70h6" />
    </>
  ),
  notifications: (
    <>
      <path d="M60 30c-12 0-19 9-19 20v12l-7 9h52l-7-9V50c0-11-7-20-19-20z" />
      <path d="M53 78a7 7 0 0014 0" />
      <path d="M96 34l6-6M24 34l-6-6" />
    </>
  ),
  schedule: (
    <>
      <rect x="22" y="32" width="76" height="62" rx="7" />
      <path d="M22 48h76M38 24v14M82 24v14" />
      <path d="M36 62h12M56 62h12M76 62h8M36 76h12M56 76h12" />
    </>
  ),
  students: (
    <>
      <circle cx="46" cy="48" r="13" />
      <path d="M26 82c0-11 9-18 20-18s20 7 20 18" />
      <circle cx="84" cy="52" r="10" />
      <path d="M72 78c2-8 6-12 12-12s10 4 12 11" />
    </>
  ),
  grading: (
    <>
      <rect x="26" y="28" width="60" height="70" rx="6" />
      <path d="M40 44h32M40 56h32" />
      <path d="M40 70h14" />
      <circle cx="88" cy="76" r="17" />
      <path d="M81 76l5 5 10-11" />
    </>
  ),
  alerts: (
    <>
      <path d="M60 28l34 60H26z" />
      <path d="M60 50v16M60 74v2" />
    </>
  ),
  labs: (
    <>
      <path d="M46 28h28M52 28v22l-16 30a9 9 0 008 14h32a9 9 0 008-14L68 50V28" />
      <path d="M44 72h32" />
    </>
  ),
  certificates: (
    <>
      <rect x="24" y="34" width="72" height="48" rx="5" />
      <path d="M24 46h72M38 58h26M38 68h18" />
      <circle cx="86" cy="74" r="12" />
      <path d="M82 84l-3 10 6-3 6 3-3-10" />
    </>
  ),
  messages: (
    <>
      <path d="M28 34h64a5 5 0 015 5v34a5 5 0 01-5 5H56l-16 12V78h-12a5 5 0 01-5-5V39a5 5 0 015-5z" />
      <path d="M42 52h36M42 64h24" />
    </>
  ),
  default: (
    <>
      <rect x="26" y="30" width="68" height="62" rx="7" />
      <path d="M40 48h40M40 62h40M40 76h24" />
    </>
  ),
};

export function EmptyArt({ kind = "default", className }: { kind?: EmptyArtKind; className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden
      focusable="false"
      className={className ?? "h-24 w-24"}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g className="text-ink-300">{scenes[kind]}</g>
    </svg>
  );
}
