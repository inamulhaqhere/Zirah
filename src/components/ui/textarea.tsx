import type { TextareaHTMLAttributes } from "react";
import { cn } from "./cn";
import { fieldClasses } from "./field-styles";

export interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> {
  className?: string;
  /** Marks the field invalid (sets `aria-invalid`). */
  invalid?: boolean;
}

export function Textarea({ className, invalid, ...props }: TextareaProps) {
  return (
    <textarea
      className={cn(fieldClasses, "min-h-24 resize-y px-3 py-2 leading-relaxed", className)}
      {...props}
      aria-invalid={invalid ?? props["aria-invalid"]}
    />
  );
}
