/**
 * Joins truthy class names.
 *
 * There is no tailwind-merge in this project: when two classes set the same
 * property, CSS order decides, not argument order. Pass a complete class
 * string rather than trying to "override" a single utility.
 */
export function cn(...classes: ReadonlyArray<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
