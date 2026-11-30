import type { SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "./cn";
import { fieldClasses } from "./field-styles";

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "className"> {
  /** Classes for the `<select>` element. */
  className?: string;
  /** Classes for the wrapping element (e.g. `max-w-xs`). */
  wrapperClassName?: string;
  /** Marks the field invalid (sets `aria-invalid`). */
  invalid?: boolean;
}

/** Styled native `<select>`; the options stay native for accessibility. */
export function Select({ className, wrapperClassName, invalid, children, ...props }: SelectProps) {
  return (
    <span className={cn("relative inline-flex w-full", wrapperClassName)}>
      <select
        className={cn(fieldClasses, "h-10 cursor-pointer appearance-none py-0 pl-3 pr-10", className)}
        {...props}
        aria-invalid={invalid ?? props["aria-invalid"]}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted"
        strokeWidth={1.75}
        aria-hidden
      />
    </span>
  );
}
