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

/** Small typo-tolerant match: every letter of the query appears in order. */
function fuzzy(haystack: string, needle: string): boolean {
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
 * ⌘K destination jump for portals with more destinations than a rail can hold.
 * The dialog traps focus, restores it to the trigger on close, and navigates
 * with the keyboard alone.
 */
export function CommandMenu({ items, label = "Search pages" }: { items: CommandItem[]; label?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const results = useMemo(() => filterCommands(items, query), [items, query]);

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
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const option = listRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    option?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const go = (href: string) => {
    close();
    router.push(href);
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
      const chosen = results[active];
      if (chosen) {
        event.preventDefault();
        go(chosen.href);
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
                aria-label="Go to page"
                placeholder="Go to a page…"
                className="h-12 w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-muted"
              />
              <kbd className="shrink-0 rounded-control border border-line px-1.5 py-0.5 text-[11px] text-muted">esc</kbd>
            </div>

            <ul ref={listRef} id="command-results" role="listbox" aria-label="Destinations" className="max-h-[52vh] overflow-y-auto p-1.5">
              {results.length === 0 && (
                <li className="px-3 py-6 text-center text-sm text-muted">Nothing matches “{query}”.</li>
              )}
              {results.map((item, index) => (
                <li
                  key={item.href}
                  id={`command-option-${index}`}
                  role="option"
                  aria-selected={index === active}
                  data-active={index === active}
                >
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
                    <span className="flex-1 truncate font-medium">{item.label}</span>
                    {item.section && <span className="shrink-0 text-xs text-muted">{item.section}</span>}
                    {index === active && <CornerDownLeft className="size-3.5 shrink-0 text-muted" aria-hidden />}
                  </Link>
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
