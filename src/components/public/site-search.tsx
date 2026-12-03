"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, Loader2, Search, X } from "lucide-react";
import { cn } from "@/components/ui/cn";

type Hit = { type: "course" | "article"; title: string; href: string; note: string };

/**
 * Site search: ⌘K / Ctrl+K or "/" opens it, typing queries the public API.
 * Arrow keys move, Enter opens, Escape closes.
 */
export function SiteSearch({ tone = "light" }: { tone?: "light" | "dark" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes((event.target as HTMLElement)?.tagName ?? "");
      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        setOpen(true);
      }
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => input.current?.focus(), 20);
    else {
      setQ("");
      setHits([]);
      setActive(0);
    }
  }, [open]);

  useEffect(() => {
    if (q.trim().length < 2) {
      setHits([]);
      return;
    }
    setBusy(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/public/search?q=${encodeURIComponent(q)}`);
        const body = (await res.json()) as { data?: { hits?: Hit[] } };
        setHits(body.data?.hits ?? []);
        setActive(0);
      } catch {
        setHits([]);
      } finally {
        setBusy(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [q]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => Math.min(i + 1, hits.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter" && hits[active]) {
      event.preventDefault();
      go(hits[active].href);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex items-center gap-2 rounded-full border px-3 py-2 text-sm transition",
          tone === "dark"
            ? "border-white/25 text-white/80 hover:border-white/60 hover:text-white"
            : "border-line text-muted hover:border-ink/30 hover:text-ink"
        )}
        aria-label="Search the site"
      >
        <Search className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">Search</span>
        <kbd className={cn("hidden rounded border px-1.5 py-0.5 text-[10px] font-semibold md:inline", tone === "dark" ? "border-white/25 text-white/50" : "border-line text-muted")}>
          ⌘K
        </kbd>
      </button>

      {open ? (
        <div className="fixed inset-0 z-[70] flex items-start justify-center bg-ink/50 px-4 pt-[12vh] backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Search the site" onClick={() => setOpen(false)}>
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <Search className="size-4 text-muted" aria-hidden="true" />
              <input
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Search programmes and articles…"
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
                aria-label="Search query"
                aria-controls="site-search-results"
              />
              {busy ? <Loader2 className="size-4 animate-spin text-muted" aria-hidden="true" /> : null}
              <button type="button" onClick={() => setOpen(false)} aria-label="Close search" className="rounded p-1 text-muted hover:bg-mist hover:text-ink">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <ul id="site-search-results" className="max-h-[52vh] overflow-y-auto p-2" aria-live="polite">
              {q.trim().length < 2 ? (
                <li className="px-3 py-6 text-center text-sm text-muted">Type at least two letters — try “cyber”, “data” or “career”.</li>
              ) : hits.length === 0 && !busy ? (
                <li className="px-3 py-6 text-center text-sm text-muted">Nothing matched “{q}”. Try a shorter word.</li>
              ) : (
                hits.map((hit, index) => (
                  <li key={hit.href}>
                    <button
                      type="button"
                      onMouseEnter={() => setActive(index)}
                      onClick={() => go(hit.href)}
                      className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition", index === active ? "bg-mist" : "hover:bg-mist/60")}
                    >
                      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-muted ring-1 ring-line">
                        <BookOpen className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">{hit.title}</span>
                        <span className="block text-xs text-muted">{hit.note}</span>
                      </span>
                      <ArrowRight className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      ) : null}
    </>
  );
}
