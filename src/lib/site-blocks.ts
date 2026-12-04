// Block kinds an admin can add to a page. Keep this module free of server imports:
// the site editor (a client component) reads it directly.
export const BLOCK_KINDS = ["HEADING", "PARAGRAPH", "NOTICE", "CTA", "IMAGE", "QUOTE", "LIST", "DIVIDER", "BUTTON"] as const;

export type BlockKind = (typeof BLOCK_KINDS)[number];

export const BLOCK_HINTS: Record<BlockKind, string> = {
  HEADING: "A section heading.",
  PARAGRAPH: "A paragraph of text.",
  NOTICE: "A highlighted announcement.",
  CTA: "A sentence with a button — put the link in the Link field.",
  IMAGE: "A picture by URL — upload it under Brand assets or paste any https address; text becomes the alt caption.",
  QUOTE: "A pull quote.",
  LIST: "One bullet per line.",
  DIVIDER: "A thin separator line; no text needed.",
  BUTTON: "A single button — text is the label, Link is where it goes.",
};
