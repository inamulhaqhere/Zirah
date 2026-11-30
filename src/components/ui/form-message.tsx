import type { HTMLAttributes } from "react";
import { CircleCheck, CircleExclamationPoint } from "lucide-react";
import { cn } from "./cn";

export interface FormMessageProps extends HTMLAttributes<HTMLParagraphElement> {
  type: "error" | "success";
}

/** One-line feedback under a form: errors interrupt, success is announced politely. */
export function FormMessage({ type, className, children, ...props }: FormMessageProps) {
  const isError = type === "error";
  const Icon = isError ? CircleExclamationPoint : CircleCheck;
  return (
    <p
      role={isError ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-control border px-3 py-2 text-sm font-medium",
        isError ? "border-red-200 bg-red-50 text-red-700" : "border-success-200 bg-success-50 text-success-700",
        className
      )}
      {...props}
    >
      <Icon className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
      {children}
    </p>
  );
}
