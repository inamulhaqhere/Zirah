"use client";

import { useEffect, useState } from "react";
import { Check, Link2 } from "lucide-react";
import { Button } from "../ui";

/**
 * Copies an absolute link to a portal path. Used where the link is meant to be
 * shared outside the portal (a certificate check, a student record).
 */
export function CopyLinkButton({
  path,
  label = "Copy link",
  copiedLabel = "Copied",
  size = "sm",
}: {
  path: string | null | undefined;
  label?: string;
  copiedLabel?: string;
  size?: "sm" | "md";
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!path) return null;

  const copy = async () => {
    const url = new URL(path, window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Clipboard denied: fall back to a prompt so the link is still obtainable.
      window.prompt("Copy this link", url);
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size={size}
      onClick={copy}
      leftIcon={copied ? <Check className="text-success-700" /> : <Link2 />}
    >
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </Button>
  );
}
