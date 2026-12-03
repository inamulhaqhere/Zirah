"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search } from "lucide-react";
import { cn } from "./cn";
import { trapTabKey } from "./focus";

export interface CommandItem {
  href: string;
  label: string;
  section?: string;
}

/** An in-place command (no navigation) offered beside the page jump list. */
export interface CommandAction {
  id: string;
  label: string;
  section?: string;
  run: () => void | Promise<void>;
}

interface RemoteHit {
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

interface RemoteGroup {
  id: string;
  label: string;
  items: RemoteHit[];
}

const RECENTS_KEY = "zirah-command-recents";

function readRecents(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENTS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string").slice(0, 4) : [];
  } catch {
    return [];
  }
}

function writeRecent(href: string) {
  try {
    const next = [href, ...readRecents().filter((value) => value !== href)].slice(0, 4);
    window.localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
  } catch {
    /* private mode: recents are a convenience, not a promise */
  }
}

/** Small typo-tolerant match: every letter of the query appears in order. */function fuzzy(haystack: string, needle: string): boolean {
  if (!needle) return true;
  let index = 0;
  for (const char of needle) {
    index = haystack.indexOf(char, index);
    if (index === -1) return false;
    index += 1;
  }
  return true;
}

export function filterCommands(items: CommandItem[], query: string): CommandItem[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return items;
  const starts: CommandItem[] = [];
  const contains: CommandItem[] = [];
  const loose: CommandItem[] = [];
  for (const item of items) {
    const label = item.label.toLowerCase();
    if (label.startsWith(needle)) starts.push(item);
    else if (label.includes(needle)) contains.push(item);
    else if (fuzzy(label, needle)) loose.push(item);
  }
  return [...starts, ...contains, ...loose];
}

/**
 * ⌘K jump list. Destinations and in-place actions filter locally; when a
 * `recordsEndpoint` is given, students, courses, payments and certificates are
 * searched server-side and grouped under their own headings.
 */
export function CommandMenu({
  items,
  actions = [],
  label = "Search pages",
  recordsEndpoint = "/api/search",
}: {
  items: CommandItem[];
  actions?: CommandAction[];
  label?: string;
  recordsEndpoint?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [running, setRunning] = useState<string | null>(null);
  const [groups, setGroups] = useState<RemoteGroup[]>([]);
  const [searching, setSearching] = useState(false);
  const [recents, setRecents] = useState<string[]>([]);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const entries = useMemo(() => {
    const actionHits = filterCommands(
      actions.map((action) => ({ href: action.id, label: action.label, section: action.section ?? "Action" })),
      query
    );
    const pageHits = filterCommands(items, query);
    const recordHits = groups.flatMap((group) =>
      group.items.map((item) => ({
        href: item.href,
        label: item.title,
        subtitle: item.subtitle,
        section: group.label,
        kind: "record" as const,
      }))
    );
    const recentHits = query.trim()
      ? []
      : recents
          .map((href) => items.find((item) => item.href === href))
          .filter((item): item is CommandItem => Boolean(item))
          .map((item) => ({ ...item, section: "Recent" }));
    return [
      ...recentHits.map((hit) => ({ ...hit, kind: "page" as const })),
      ...actionHits.map((hit) => ({ ...hit, kind: "action" as const })),
      ...recordHits,
      ...pageHits.map((hit) => ({ ...hit, kind: "page" as const })),
    ];
  }, [actions, items, query, groups, recents]);
  const results = entries;

  const close = () => {
    setOpen(false);
    setQuery("");
    setActive(0);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setRecents(readRecents());
      inputRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    const needle = query.trim();
    if (!open || !recordsEndpoint || needle.length < 2) {
      setGroups([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`${recordsEndpoint}?q=${encodeURIComponent(needle)}`, {
          signal: controller.signal,
          headers: { accept: "application/json" },
        });
        if (!response.ok) return;
        const body: { data?: { groups?: RemoteGroup[] } } = await response.json();
        setGroups(body.data?.groups ?? []);
      } catch {
        /* aborted or offline: keep the page list usable */
      } finally {
        setSearching(false);
      }
    }, 180);
    return () => {
      controller.abort();
      clearTimeout(timer);
      setSearching(false);
    };
  }, [open, query, recordsEndpoint]);

  useEffect(() => {
    if (!open) return;
    const option = listRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    option?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const go = (href: string) => {
    writeRecent(href);
    close();
    router.push(href);
  };

  const runAction = async (id: string) => {
    const action = actions.find((entry) => entry.id === id);
    if (!action) return;
    setRunning(id);
    try {
      await action.run();
    } finally {
      setRunning(null);
      close();
    }
  };

  const choose = (index: number) => {
    const entry = entries[index];
    if (!entry) return;
    if (entry.kind === "action") void runAction(entry.href);
    else go(entry.href);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((value) => (value + step + results.length) % results.length);
      return;
    }
    if (event.key === "Enter") {
      if (entries[active]) {
        event.preventDefault();
        choose(active);
      }
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label} (Command K)`}
        className="inline-flex h-10 items-center gap-2 rounded-control border border-line bg-white px-2.5 text-sm text-muted transition-colors hover:border-ink-300 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{ outlineColor: "var(--zirah-focus)" }}
      >
        <Search className="size-[18px]" strokeWidth={1.75} aria-hidden />
        <span className="hidden xl:inline">{label}</span>
        <kbd className="hidden rounded-control border border-line bg-mist px-1.5 py-0.5 text-[11px] font-medium tracking-wide text-ink-700 xl:inline">
          ⌘K
        </kbd>
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]">
          <div className="absolute inset-0 animate-fade bg-ink/45" aria-hidden onClick={close} />
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            onKeyDown={(event) => {
              onKeyDown(event);
              trapTabKey(event, event.currentTarget);
            }}
            className="relative w-full max-w-lg animate-zirah-rise overflow-hidden rounded-panel border border-line bg-white shadow-lift"
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-[18px] shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(0);
                }}
                role="combobox"
                aria-expanded="true"
                aria-controls="command-results"
                aria-autocomplete="list"
                aria-activedescendant={results[active] ? `command-option-${active}` : undefined}
                aria-label="Search pages and records"
                placeholder="Search pages, students, courses…"
                className="h-12 w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-muted"
              />
              <kbd className="shrink-0 rounded-control border border-line px-1.5 py-0.5 text-[11px] text-muted">esc</kbd>
            </div>

            <ul ref={listRef} id="command-results" role="listbox" aria-label="Destinations" className="max-h-[52vh] overflow-y-auto p-1.5">
              {results.length === 0 && (
                <li className="px-3 py-6 text-center text-sm text-muted">
                  {searching ? "Searching records…" : `Nothing matches “${query}”.`}
                </li>
              )}
              {results.map((item, index) => (
                <li
                  key={`${item.kind}-${item.href}-${index}`}
                  id={`command-option-${index}`}
                  role="option"
                  aria-selected={index === active}
                  data-active={index === active}
                >
                  {item.kind === "action" ? (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => choose(index)}
                      onPointerEnter={() => setActive(index)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-left text-sm",
                        index === active ? "bg-accent-soft text-ink" : "text-ink-700"
                      )}
                    >
                      <span className="flex-1 truncate font-medium">{item.label}</span>
                      <span className="shrink-0 text-xs text-muted">{running === item.href ? "Working…" : item.section}</span>
                      {index === active && <CornerDownLeft className="size-3.5 shrink-0 text-muted" aria-hidden />}
                    </button>
                  ) : (
                    <Link
                      href={item.href}
                      tabIndex={-1}
                      onClick={close}
                      onPointerEnter={() => setActive(index)}
                      className={cn(
                        "flex items-center gap-3 rounded-control px-3 py-2.5 text-sm",
                        index === active ? "bg-accent-soft text-ink" : "text-ink-700"
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">
                          <Highlight text={item.label} query={query} />
                        </span>
                        {"subtitle" in item && item.subtitle && (
                          <span className="block truncate text-xs text-muted">{item.subtitle}</span>
                        )}
                      </span>
                      {item.section && <span className="shrink-0 text-xs text-muted">{item.section}</span>}
                      {index === active && <CornerDownLeft className="size-3.5 shrink-0 text-muted" aria-hidden />}
                    </Link>
                  )}
                </li>
              ))}
            </ul>

            <p className="border-t border-line px-4 py-2 text-[11px] text-muted">
              <span aria-hidden>↑ ↓</span> to move · <span aria-hidden>↵</span> to open · <span aria-hidden>esc</span> to close
            </p>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Bolds the part of a label the query actually explains, so a hit in the middle
 * of "Mentor · Grading queue" is visible without reading the whole row.
 */
function Highlight({ text, query }: { text: string; query: string }) {
  const needle = query.trim().toLowerCase();
  if (!needle) return <>{text}</>;
  const at = text.toLowerCase().indexOf(needle);
  if (at === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-[3px] bg-accent-soft px-0.5 text-ink">{text.slice(at, at + needle.length)}</mark>
      {text.slice(at + needle.length)}
    </>
  );
}
