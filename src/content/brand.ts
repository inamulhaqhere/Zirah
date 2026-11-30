/**
 * ZIRAH Academy — official brand copy.
 *
 * The statements below are the approved wording. Use them word for word:
 * never rewrite, shorten, paraphrase or translate them.
 * Source: docs/REQUIREMENTS.md (Brand section).
 */

export const BRAND_NAME = "Zirah Academy";

/** Tagline, always in capitals with full stops. */
export const TAGLINE = "MASTERY. ORIGINALITY. BELONGING.";

export const VISION =
  "To build a generation of exceptionally skilled, creative and independent cybersecurity professionals who challenge conventional thinking and push beyond limitations.";

export const BELIEF =
  "We believe potential exists everywhere, but opportunity does not. We aspire to bridge that gap.";

export const MISSION =
  "To make cybersecurity education an experience of discovery, mastery and innovation, while building a community where people uplift one another.";

export const PROMISE = "Your starting point does not determine how far you can go.";

/** The three statements shown together as "who we are". */
export const PURPOSE = [
  { key: "vision", label: "Our Vision", text: VISION },
  { key: "belief", label: "Our Belief", text: BELIEF },
  { key: "mission", label: "Our Mission", text: MISSION },
] as const;
