import type { InputHTMLAttributes } from "react";
import { cn } from "./cn";
import { fieldClasses } from "./field-styles";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "className"> {
  /** Classes for the `<input>` element. */
  className?: string;
  /** Marks the field invalid (sets `aria-invalid`). */
  invalid?: boolean;
}

export function Input({ className, invalid, ...props }: InputProps) {
  return (
    <input
      className={cn(fieldClasses, "h-10 px-3", className)}
      {...props}
      aria-invalid={invalid ?? props["aria-invalid"]}
    />
  );
}
