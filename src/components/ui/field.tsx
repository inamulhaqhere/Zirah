import { useId, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "./cn";

export interface FieldContext {
  /** Value for `aria-describedby` on the control (undefined when there is nothing to describe). */
  describedBy: string | undefined;
  /** `id` for the control, when the field is used without a render function. */
  id: string;
}

export interface FieldProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Visible label. */
  label: ReactNode;
  /** Helping text under the control. */
  hint?: ReactNode;
  /** Error text; switches the label and message to the error style. */
  error?: ReactNode;
  /** Shows the required marker (add `required` on the control as well). */
  required?: boolean;
  /** `id` of the control; defaults to a generated id. */
  htmlFor?: string;
  /**
   * Controls, or a function that receives the wiring context so the control
   * can set `aria-describedby` itself.
   */
  children?: ReactNode | ((ctx: FieldContext) => ReactNode);
}

/** Label + control + hint + error, wired for screen readers. */
export function Field({ label, hint, error, required, htmlFor, className, children }: FieldProps) {
  const generated = useId();
  const id = htmlFor ?? generated;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  // When there is an error the hint is not rendered, so only the error is announced.
  const describedParts = [error ? errorId : hint ? hintId : null];
  const describedBy = describedParts.length > 0 ? describedParts.join(" ") : undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className={cn("text-sm font-semibold", error ? "text-red-700" : "text-ink")}>
        {label}
        {required && (
          <>
            <span className="ml-0.5 text-red" aria-hidden>
              *
            </span>
            <span className="sr-only">(required)</span>
          </>
        )}
      </label>
      {typeof children === "function"
        ? children({ describedBy, id })
        : children}
      {error ? (
        <p id={errorId} className="flex items-start gap-1.5 text-sm font-medium text-red-700">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
