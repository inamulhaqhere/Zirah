"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Circle, NotebookPen } from "lucide-react";
import { safeUrl } from "@/lib/client/student";
import { cn } from "@/components/ui/cn";

export interface ReadinessItem {
  label: string;
  url?: string | null;
}

interface StoredLab {
  done: number[];
  notes: string;
}

const keyFor = (labId: string) => `zirah-lab-${labId}`;

function read(labId: string): StoredLab {
  try {
    const raw = window.localStorage.getItem(keyFor(labId));
    if (!raw) return { done: [], notes: "" };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { done: [], notes: "" };
    const value = parsed as { done?: unknown; notes?: unknown };
    return {
      done: Array.isArray(value.done) ? value.done.filter((index): index is number => typeof index === "number") : [],
      notes: typeof value.notes === "string" ? value.notes : "",
    };
  } catch {
    return { done: [], notes: "" };
  }
}

/**
 * Readiness checklist and working notes, kept on this device so a half-finished
 * lab survives a refresh. Submitting the lab is still the only thing mentors see.
 */
export function LabChecklist({ labId, items, title = "Before you start" }: { labId: string; items: ReadinessItem[]; title?: string }) {
  const [state, setState] = useState<StoredLab>({ done: [], notes: "" });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setState(read(labId));
    setReady(true);
  }, [labId]);

  const save = (next: StoredLab) => {
    setState(next);
    try {
      window.localStorage.setItem(keyFor(labId), JSON.stringify(next));
    } catch {
      /* private mode: keep the in-memory state */
    }
  };

  const toggle = (index: number) =>
    save({
      ...state,
      done: state.done.includes(index) ? state.done.filter((value) => value !== index) : [...state.done, index],
    });

  const checked = state.done.filter((index) => index < items.length).length;

  return (
    <section aria-labelledby={`lab-${labId}-ready`} className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 id={`lab-${labId}-ready`} className="text-sm font-semibold text-ink">{title}</h3>
        <span className="text-xs text-muted" role="status">{checked}/{items.length} ready</span>
      </div>
      <ul className="flex flex-col gap-1">
        {items.map((item, index) => {
          const on = state.done.includes(index);
          const url = safeUrl(item.url);
          return (
            <li key={index}>
              <button
                type="button"
                onClick={() => toggle(index)}
                aria-pressed={on}
                className="flex min-h-11 w-full items-start gap-2 rounded-control px-1 py-1.5 text-left text-sm text-ink-700 transition-colors hover:bg-mist focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {on ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent" strokeWidth={1.9} aria-hidden />
                ) : (
                  <Circle className="mt-0.5 size-4 shrink-0 text-muted" strokeWidth={1.7} aria-hidden />
                )}
                <span className={cn("min-w-0", on && "text-muted line-through")}>
                  {item.label}
                  {url && (
                    <>
                      {" "}
                      <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline-offset-4 hover:underline">
                        Open link
                      </a>
                    </>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <label className="flex flex-col gap-1.5">
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
          <NotebookPen className="size-3.5" aria-hidden /> Your notes (kept on this device)
        </span>
        <textarea
          value={state.notes}
          onChange={(event) => save({ ...state, notes: event.target.value })}
          rows={3}
          placeholder="Commands, findings, what to try next…"
          className="w-full rounded-control border border-line bg-white px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-accent focus-visible:ring-2 focus-visible:ring-accent/30"
        />
      </label>
      <p className="text-xs text-muted">{ready && checked === items.length && items.length > 0 ? "Checklist complete. Submit the lab when your work is ready." : "Saved on this device only — submit the lab to send it to your mentor."}</p>
    </section>
  );
}
