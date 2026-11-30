"use client";

import { useId, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { fieldClasses } from "@/components/ui/field-styles";

export interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  /** Classes for the `<input>` element. */
  className?: string;
  /** Marks the field invalid (sets `aria-invalid` and the red border). */
  invalid?: boolean;
}

/** Password field with a keyboard-reachable show/hide toggle. */
export function PasswordInput({ className, invalid, ...props }: PasswordInputProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const toggleId = `${id}-toggle`;

  return (
    <span className="relative block w-full">
      <input
        type={visible ? "text" : "password"}
        autoComplete={props.autoComplete ?? "current-password"}
        aria-invalid={invalid ?? props["aria-invalid"]}
        aria-describedby={props["aria-describedby"] ? `${props["aria-describedby"]} ${toggleId}` : toggleId}
        className={cn(fieldClasses, "h-10 pr-11", className)}
        {...props}
      />
      <button
        id={toggleId}
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-pressed={visible}
        aria-label={visible ? "Hide password" : "Show password"}
        disabled={props.disabled}
        className="absolute top-0 right-0 flex h-10 w-10 items-center justify-center rounded-r-control text-muted transition-colors hover:bg-mist hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-red disabled:pointer-events-none disabled:opacity-50"
      >
        {visible ? <EyeOff className="size-[18px]" strokeWidth={1.75} aria-hidden /> : <Eye className="size-[18px]" strokeWidth={1.75} aria-hidden />}
      </button>
    </span>
  );
}
