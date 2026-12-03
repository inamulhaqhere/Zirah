"use client";

import { createElement, useEffect, useState, type ElementType, type ReactNode } from "react";
import { cn } from "./cn";

/**
 * True once mounted and only when the visitor allows motion. Kept false during
 * SSR and the first client render so the server output is always visible.
 */
function useMotionEnabled() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setEnabled(!query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return enabled;
}

const STAGGER_STEPS = [
  "stagger-1",
  "stagger-2",
  "stagger-3",
  "stagger-4",
  "stagger-5",
  "stagger-6",
  "stagger-7",
  "stagger-8",
] as const;

// Delays the direct children of Stagger, so StaggerItem only owns the entrance.
// Capped at eight: past that a list feels slow rather than choreographed.
const STAGGER_CHILDREN = [
  "[&>*:nth-child(1)]:stagger-1",
  "[&>*:nth-child(2)]:stagger-2",
  "[&>*:nth-child(3)]:stagger-3",
  "[&>*:nth-child(4)]:stagger-4",
  "[&>*:nth-child(5)]:stagger-5",
  "[&>*:nth-child(6)]:stagger-6",
  "[&>*:nth-child(7)]:stagger-7",
  "[&>*:nth-child(8)]:stagger-8",
  "[&>*:nth-child(n+9)]:stagger-8",
].join(" ");

export interface RevealProps {
  children: ReactNode;
  /** Extra delay in milliseconds, applied after the 240ms rise starts. */
  delay?: number;
  className?: string;
  as?: ElementType;
}

/** Fades and lifts its children in on mount. No animation on the server. */
export function Reveal({ children, delay = 0, className, as: Tag = "div" }: RevealProps) {
  const animate = useMotionEnabled();
  const style = animate && delay > 0 ? { animationDelay: `${delay}ms` } : undefined;

  return createElement(
    Tag,
    { className: cn(animate && "animate-rise", className), style },
    children
  );
}

export interface StaggerProps {
  children: ReactNode;
  className?: string;
  as?: ElementType;
}

/** Container that walks its direct children in 40ms steps. Pair with StaggerItem. */
export function Stagger({ children, className, as: Tag = "div" }: StaggerProps) {
  return createElement(Tag, { className: cn(STAGGER_CHILDREN, className) }, children);
}

export interface StaggerItemProps {
  children: ReactNode;
  /** 1-based step, 1–6; defaults to 1. */
  step?: number;
  className?: string;
  as?: ElementType;
}

/** One child of Stagger: rises in at its step's delay. */
export function StaggerItem({ children, step = 1, className, as: Tag = "div" }: StaggerItemProps) {
  const animate = useMotionEnabled();
  const index = Math.min(Math.max(Math.round(step), 1), STAGGER_STEPS.length);

  return createElement(
    Tag,
    {
      className: cn(animate && "animate-rise", animate && STAGGER_STEPS[index - 1], className),
    },
    children
  );
}
