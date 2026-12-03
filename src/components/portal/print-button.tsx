"use client";

import { Printer } from "lucide-react";
import { buttonClasses } from "@/components/ui";

export function PrintButton({ label = "Print / save as PDF" }: { label?: string }) {
  return (
    <button type="button" className={buttonClasses({ variant: "secondary" })} onClick={() => window.print()}>
      <Printer aria-hidden className="size-4" />
      {label}
    </button>
  );
}
