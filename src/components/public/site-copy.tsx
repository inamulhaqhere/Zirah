import { EditableText } from "./visual-editor";
import { CONTENT_FIELDS, getSiteContent } from "@/lib/services/site-content";

const LABELS = new Map(CONTENT_FIELDS.map((field) => [field.id, field.label]));

type Tag = "span" | "p" | "h1" | "h2" | "h3" | "div" | "figcaption";

/** Published copy for one registry key, editable in place when an admin is editing. */
export async function SiteCopy({
  contentKey,
  fallback,
  as = "span",
  multiline = false,
  className,
}: {
  contentKey: string;
  fallback: string;
  as?: Tag;
  multiline?: boolean;
  className?: string;
}) {
  const copy = await getSiteContent();
  return (
    <EditableText
      contentKey={contentKey}
      fallback={copy[contentKey] ?? fallback}
      as={as}
      multiline={multiline}
      className={className}
      label={LABELS.get(contentKey) ?? contentKey}
    />
  );
}
