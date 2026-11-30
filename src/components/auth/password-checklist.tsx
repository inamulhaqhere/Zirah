"use client";

import { Check, X } from "lucide-react";
import { cn } from "@/components/ui/cn";

export interface PasswordChecklistProps {
  /** Rule list of `assessPassword`; pass `assessment.failed` keys. */
  failedKeys: string[];
  /** All rules, in display order. */
  rules: { key: string; label: string }[];
  /** Hides the list until the user starts typing. */
  visible?: boolean;
  id?: string;
  className?: string;
}

/** Live checklist of password rules: met rules are ticked, open ones keep an open marker. */
export function PasswordChecklist({ failedKeys, rules, visible = true, id, className }: PasswordChecklistProps) {
  if (!visible) return null;
  return (
    <ul id={id} className={cn("grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2", className)}>
      {rules.map((rule) => {
        const met = !failedKeys.includes(rule.key);
        return (
          <li
            key={rule.key}
            className={cn("flex items-start gap-2 text-sm", met ? "text-success-700" : "text-muted")}
            aria-label={`${rule.label}: ${met ? "met" : "not met yet"}`}
          >
            {met ? (
              <Check className="mt-0.5 size-4 shrink-0" strokeWidth={2.25} aria-hidden />
            ) : (
              <X className="mt-0.5 size-4 shrink-0 text-ink-300" strokeWidth={2.25} aria-hidden />
            )}
            <span>{rule.label}</span>
          </li>
        );
      })}
    </ul>
  );
}
