"use client";

// In-place editing on the live site. A signed-in editor presses "Edit page" and every
// editable string grows a pencil; clicking one opens a small field panel. Saves land as
// drafts, so visitors keep seeing the published copy until someone presses Publish.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { ArrowUpRight, Check, Eye, Loader2, Pencil, RotateCcw, Save, Undo2, X } from "lucide-react";
import { apiSend, errorMessage } from "@/lib/client/api";
import { cn } from "@/components/ui/cn";

type DraftMap = Record<string, string>;

export interface OpenField {
  key: string;
  label: string;
  fallback: string;
  multiline: boolean;
}

interface EditorState {
  editing: boolean;
  draft: DraftMap;
  saved: DraftMap;
  open: OpenField | null;
  openField: (field: OpenField) => void;
  closeField: () => void;
  setValue: (key: string, value: string) => void;
  reset: (key: string) => void;
  setEditing: (value: boolean) => void;
}

const EditorContext = createContext<EditorState | null>(null);

export function useVisualEditor(): EditorState | null {
  return useContext(EditorContext);
}

/** Draft value for a key, resolved against the published fallback. */
export function useEdit(key: string, fallback: string) {
  const state = useVisualEditor();
  // Unpublished copy shows only while editing; visitors and plain browsing get the live text.
  const pending = Boolean(state && state.draft[key] !== undefined && state.draft[key] !== state.saved[key]);
  const value = state?.editing && state.draft[key] !== undefined ? state.draft[key] : fallback;
  return { value, pending };
}

/**
 * Editable copy. Visitors get exactly the published markup; an editor in edit mode gets the
 * same text as a button that opens the field panel.
 */
export function EditableText({
  contentKey,
  fallback,
  as: Tag = "span",
  multiline = false,
  className,
  label,
}: {
  contentKey: string;
  fallback: string;
  as?: "span" | "p" | "h1" | "h2" | "h3" | "div" | "figcaption";
  multiline?: boolean;
  className?: string;
  label?: string;
}) {
  const state = useVisualEditor();
  const { value, pending } = useEdit(contentKey, fallback);

  if (!state?.editing) {
    if (value === "") return null;
    return <Tag className={className}>{value}</Tag>;
  }

  const open = (event: ReactMouseEvent | ReactKeyboardEvent) => {
    // Editable copy can sit inside a link (button labels); never follow it while editing.
    event.preventDefault();
    event.stopPropagation();
    state.openField({ key: contentKey, label: label ?? contentKey, fallback, multiline });
  };

  return (
    <Tag className={className}>
      <span
        role="button"
        tabIndex={0}
        onClick={open}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") open(event);
        }}
        className={cn(
          "group/edit relative -mx-1 inline cursor-pointer rounded-sm px-1 text-left outline-none ring-emerald-700 ring-offset-2 transition hover:bg-emerald-50/80 focus-visible:ring-2",
          pending && "bg-amber-100/70"
        )}
        title={`Edit: ${label ?? contentKey}`}
      >
        {value === "" ? <span className="text-emerald-800/60 italic">Empty — click to write</span> : value}
        <Pencil className="ml-1 inline size-[0.6em] shrink-0 text-emerald-700 opacity-70 group-hover/edit:opacity-100" aria-hidden />
      </span>
    </Tag>
  );
}

function FieldPanel() {
  const state = useVisualEditor();
  const field = state?.open ?? null;
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!field) return;
    setDraft(state?.draft[field.key] ?? field.fallback);
    const id = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(id);
    // Reopening the same field should reload its current draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [field?.key]);

  useEffect(() => {
    if (!field) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") state?.closeField();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [field, state]);

  if (!state || !field) return null;

  const save = () => {
    state.setValue(field.key, draft);
    state.closeField();
  };

  return (
    <div className="fixed inset-x-0 bottom-24 z-[80] mx-auto w-[min(38rem,calc(100vw-1.5rem))] rounded-xl border border-emerald-900/20 bg-white p-3 shadow-2xl sm:bottom-20">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-emerald-900">{field.label}</p>
        <button type="button" onClick={state.closeField} className="rounded-md p-1 text-ink/50 hover:bg-ink/5 hover:text-ink" aria-label="Close field">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <label className="sr-only" htmlFor={`field-${field.key}`}>
        {field.label}
      </label>
      <textarea
        id={`field-${field.key}`}
        ref={inputRef}
        value={draft}
        rows={field.multiline ? 5 : 2}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !field.multiline && !event.shiftKey) {
            event.preventDefault();
            save();
          }
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) save();
        }}
        className="w-full resize-y rounded-lg border border-ink/20 bg-white px-3 py-2 font-sans text-sm leading-relaxed text-ink outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/25"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <button type="button" onClick={save} className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800">
          <Check className="size-3.5" aria-hidden /> Save draft
        </button>
        <button
          type="button"
          onClick={() => {
            setDraft(field.fallback);
            state.reset(field.key);
            state.closeField();
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-ink/20 px-3 py-1.5 font-medium text-ink hover:bg-ink/5"
        >
          <Undo2 className="size-3.5" aria-hidden /> Use published
        </button>
        <span className="ml-auto text-ink/50">Saved as a draft until you publish</span>
      </div>
    </div>
  );
}

function EditorChrome() {
  const state = useVisualEditor()!;
  const [status, setStatus] = useState<{ tone: "idle" | "busy" | "ok" | "error"; text: string }>({ tone: "idle", text: "" });
  const [busy, setBusy] = useState(false);

  if (!state.editing) {
    return (
      <button
        type="button"
        onClick={() => state.setEditing(true)}
        className="fixed bottom-4 right-4 z-[75] inline-flex items-center gap-2 rounded-full bg-[#10231d] px-4 py-2.5 text-xs font-semibold text-white shadow-lg ring-1 ring-white/20 transition hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        <Pencil className="size-4" aria-hidden /> Edit page
      </button>
    );
  }

  const pending = Object.keys(state.draft).filter((key) => state.draft[key] !== state.saved[key]);

  const publish = async () => {
    setBusy(true);
    setStatus({ tone: "busy", text: "Publishing…" });
    try {
      const result = await apiSend<{ published: number }>("/api/admin/content/publish", "POST", {});
      setStatus({ tone: "ok", text: result.published ? `Published ${result.published} change${result.published === 1 ? "" : "s"}` : "Nothing to publish" });
      window.location.reload();
    } catch (err) {
      setStatus({ tone: "error", text: errorMessage(err) });
      setBusy(false);
    }
  };

  const discard = async () => {
    setBusy(true);
    setStatus({ tone: "busy", text: "Discarding…" });
    try {
      await apiSend("/api/admin/content/drafts", "DELETE", {});
      window.location.reload();
    } catch (err) {
      setStatus({ tone: "error", text: errorMessage(err) });
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-[75] border-t border-emerald-900/30 bg-[#10231d] text-white shadow-[0_-8px_30px_rgba(0,0,0,0.25)]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 text-sm sm:px-5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-200">
          <Pencil className="size-3.5" aria-hidden /> Editing
        </span>
        <span className="text-xs text-white/70">
          {pending.length > 0 ? `${pending.length} unpublished change${pending.length === 1 ? "" : "s"}` : "Click a pencil to change the copy"}
        </span>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <a href="/preview" className="inline-flex items-center gap-1.5 rounded-md border border-white/25 px-2.5 py-1.5 text-xs font-medium hover:bg-white/10">
            <Eye className="size-3.5" aria-hidden /> Preview draft <ArrowUpRight className="size-3 opacity-60" aria-hidden />
          </a>
          <button type="button" onClick={discard} disabled={busy || pending.length === 0} className="inline-flex items-center gap-1.5 rounded-md border border-white/25 px-2.5 py-1.5 text-xs font-medium hover:bg-white/10 disabled:opacity-40">
            <RotateCcw className="size-3.5" aria-hidden /> Discard
          </button>
          <button type="button" onClick={publish} disabled={busy || pending.length === 0} className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-400 disabled:opacity-40">
            {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Save className="size-3.5" aria-hidden />} Publish
          </button>
          <button type="button" onClick={() => state.setEditing(false)} className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/25">
            <X className="size-3.5" aria-hidden /> Done
          </button>
        </span>
        <p role="status" aria-live="polite" className={cn("w-full text-xs", status.tone === "error" ? "text-red-300" : "text-emerald-200", status.tone === "idle" && "sr-only")}>
          {status.text}
        </p>
      </div>
    </div>
  );
}

export function VisualEditor({ initialDraft, initialSaved, children }: { initialDraft: DraftMap; initialSaved: DraftMap; children: ReactNode }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<DraftMap>(initialDraft);
  const [open, setOpen] = useState<OpenField | null>(null);
  const saved = useMemo(() => initialSaved, [initialSaved]);
  const queue = useRef<DraftMap>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [status, setStatus] = useState<string>("");

  const flush = useCallback(async () => {
    const values = queue.current;
    queue.current = {};
    if (Object.keys(values).length === 0) return;
    setStatus("Saving draft…");
    try {
      const result = await apiSend<{ draft: DraftMap }>("/api/admin/content/drafts", "PUT", { values });
      setDraft(result.draft);
      setStatus("Draft saved");
    } catch (err) {
      setStatus(`Could not save: ${errorMessage(err)}`);
    }
  }, []);

  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 500);
  }, [flush]);

  const setValue = useCallback(
    (key: string, value: string) => {
      setDraft((current) => ({ ...current, [key]: value }));
      queue.current = { ...queue.current, [key]: value };
      schedule();
    },
    [schedule]
  );

  const reset = useCallback(
    (key: string) => {
      setDraft((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
      queue.current = { ...queue.current, [key]: saved[key] ?? "" };
      schedule();
    },
    [saved, schedule]
  );

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const value = useMemo<EditorState>(
    () => ({ editing, draft, saved, open, openField: setOpen, closeField: () => setOpen(null), setValue, reset, setEditing }),
    [editing, draft, saved, open, setValue, reset]
  );

  return (
    <EditorContext.Provider value={value}>
      {children}
      <FieldPanel />
      <EditorChrome />
      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>
    </EditorContext.Provider>
  );
}
