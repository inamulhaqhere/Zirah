"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUp, Check, Link2, MessageCircle, Share2 } from "lucide-react";
import { cn } from "@/components/ui/cn";

/** Thin bar at the top of an article showing how far the reader has scrolled. */
export function ReadingProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      setProgress(max > 0 ? Math.min(100, Math.max(0, (doc.scrollTop / max) * 100)) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div className="fixed inset-x-0 top-0 z-[55] h-0.5 bg-transparent print:hidden" aria-hidden="true">
      <div className="h-full bg-accent transition-[width] duration-150 ease-out" style={{ width: `${progress}%` }} />
    </div>
  );
}

/** Floating jump-to-top button, shown once the reader is well past the fold. */
export function BackToTop() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 900);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!show) return null;
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="fixed right-4 bottom-5 z-40 inline-flex size-11 items-center justify-center rounded-full border border-line bg-white/90 text-ink shadow-lg backdrop-blur transition hover:bg-white motion-safe:animate-rise print:hidden"
      aria-label="Back to top"
    >
      <ArrowUp className="size-4" aria-hidden="true" />
    </button>
  );
}

/** Quick help dock: always one tap from a real conversation with the admissions team. */
export function ContactDock() {
  return (
    <Link
      href="/contact"
      className="fixed bottom-5 left-4 z-40 inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-ink/90 print:hidden"
    >
      <MessageCircle className="size-4" aria-hidden="true" />
      <span className="hidden sm:inline">Talk to admissions</span>
      <span className="sm:hidden">Ask us</span>
    </Link>
  );
}

/** Share row for articles and course pages: native share when available, copy always. */
export function ShareRow({ title, path, label = "Share" }: { title: string; path: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const url = () => (typeof window === "undefined" ? path : new URL(path, window.location.origin).toString());

  async function share() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, url: url() });
        return;
      } catch {
        // The person dismissed the sheet; fall through to copying.
      }
    }
    await copy();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <span className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">{label}</span>
      <button
        type="button"
        onClick={share}
        className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-medium transition hover:border-ink/40 hover:bg-mist"
      >
        <Share2 className="size-3.5" aria-hidden="true" /> Share
      </button>
      <button
        type="button"
        onClick={copy}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition",
          copied ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-line hover:border-ink/40 hover:bg-mist"
        )}
        aria-live="polite"
      >
        {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Link2 className="size-3.5" aria-hidden="true" />}
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}
