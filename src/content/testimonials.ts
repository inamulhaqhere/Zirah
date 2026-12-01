/**
 * Student and alumni voices shown on the public home page.
 *
 * Only quotes that were actually given to the Academy by the person named may
 * live here. Never add placeholder, paraphrased or invented quotes: the
 * Voices section renders nothing while this array is empty, which is the
 * correct state until real quotes are collected and approved.
 */
export interface Testimonial {
  /** Stable identifier, also used as the React key. */
  id: string;
  /** The person's words, verbatim — never edited beyond punctuation. */
  quote: string;
  /** Full name as the person consented to be credited. */
  name: string;
  /** Programme name as it appears in the public catalogue. */
  programme: string;
  /** Optional Academy division the person studied in (National / International). */
  division?: string;
  /** Optional factual follow-on, e.g. "Now a SOC analyst" — only if confirmed. */
  outcome?: string;
}

export const TESTIMONIALS: Testimonial[] = [];
