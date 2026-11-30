/**
 * Shared surface for text inputs, textareas and native selects.
 * The border uses ink-400 (3.1:1 on white) so the control boundary meets WCAG 1.4.11.
 */
export const fieldClasses =
  "w-full rounded-control border border-ink-400 bg-white text-sm text-ink transition-colors placeholder:text-muted hover:border-ink-500 focus-visible:border-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-100 disabled:cursor-not-allowed disabled:bg-mist disabled:text-muted disabled:border-line aria-invalid:border-red";
