import type { InputHTMLAttributes, ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "./cn";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className"> {
  className?: string;
  /** Text placed inside the wrapping `<label>`. */
  label?: ReactNode;
  /** Supporting line under the label. */
  description?: ReactNode;
}

/**
 * Native checkbox with a custom box. The input is visually hidden but stays in
 * the tab order; the visible box is the label's `peer` so it reflects every state.
 */
export function Checkbox({ className, label, description, ...props }: CheckboxProps) {
  return (
    <label
      className={cn(
        "inline-flex cursor-pointer items-start gap-3 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60",
        className
      )}
    >
      <input type="checkbox" className="peer sr-only" {...props} />
      <span
        aria-hidden
        className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-[6px] border border-ink-400 bg-white text-white transition-colors peer-checked:border-red peer-checked:bg-red peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-red"
      >
        <Check className="hidden size-3.5 peer-checked:block" strokeWidth={2.5} />
      </span>
      {(label || description) && (
        <span className="flex flex-col gap-0.5 text-sm">
          {label && <span className="font-medium text-ink">{label}</span>}
          {description && <span className="text-muted">{description}</span>}
        </span>
      )}
    </label>
  );
}
