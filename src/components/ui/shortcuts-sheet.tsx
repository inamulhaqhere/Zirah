"use client";

import { Keyboard, LogOut, Search, SquareArrowOutUpRight } from "lucide-react";
import { Modal } from "./modal";

export interface ShortcutJump {
  key: string;
  label: string;
}

export interface ShortcutsSheetProps {
  open: boolean;
  onClose: () => void;
  /** Destinations reachable with `g` then the letter shown. */
  jumps: ShortcutJump[];
}

function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex min-w-6 items-center justify-center rounded-[6px] border border-line bg-surface-2 px-1.5 py-0.5 font-sans text-[11px] font-semibold text-ink-700 shadow-[inset_0_-1px_0_rgba(0,0,0,0.08)]">
      {children}
    </kbd>
  );
}

/**
 * The keyboard map for the portals. Everything listed here is wired in the
 * shell: the command palette, this sheet and the `g` prefix jumps.
 */
export function ShortcutsSheet({ open, onClose, jumps }: ShortcutsSheetProps) {
  return (
    <Modal open={open} onClose={onClose} title="Keyboard shortcuts" description="Move around the portal without the mouse." size="md">
      <div className="flex flex-col gap-6">
        <section>
          <h3 className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">Anywhere</h3>
          <ul className="divide-y divide-line">
            <li className="flex items-center justify-between gap-4 py-2.5">
              <span className="flex items-center gap-2 text-sm text-ink">
                <Search className="size-4 text-muted" strokeWidth={1.75} aria-hidden />
                Open the command palette
              </span>
              <span className="flex items-center gap-1">
                <Key>Ctrl</Key>
                <Key>K</Key>
              </span>
            </li>
            <li className="flex items-center justify-between gap-4 py-2.5">
              <span className="flex items-center gap-2 text-sm text-ink">
                <Keyboard className="size-4 text-muted" strokeWidth={1.75} aria-hidden />
                This list
              </span>
              <Key>?</Key>
            </li>
            <li className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-sm text-ink">Close a dialog or the account menu</span>
              <Key>Esc</Key>
            </li>
            <li className="flex items-center justify-between gap-4 py-2.5">
              <span className="flex items-center gap-2 text-sm text-ink">
                <LogOut className="size-4 text-muted" strokeWidth={1.75} aria-hidden />
                Sign out
              </span>
              <span className="flex items-center gap-1">
                <Key>Shift</Key>
                <Key>Q</Key>
              </span>
            </li>
          </ul>
        </section>

        {jumps.length > 0 && (
          <section>
            <h3 className="mb-1 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">Jump to a page</h3>
            <p className="mb-2 flex items-center gap-1.5 text-xs text-muted">
              Press <Key>G</Key> then the letter
              <SquareArrowOutUpRight className="size-3.5" strokeWidth={1.75} aria-hidden />
            </p>
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {jumps.map((jump) => (
                <li
                  key={jump.key}
                  className="flex items-center justify-between gap-3 rounded-control border border-line bg-white px-3 py-2"
                >
                  <span className="truncate text-sm text-ink">{jump.label}</span>
                  <Key>{jump.key.toUpperCase()}</Key>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Modal>
  );
}
