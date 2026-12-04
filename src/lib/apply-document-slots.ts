// The document checklist an applicant fills in and staff review. Deliberately free of server imports:
// the wizard is a client component and the admin console reads the same slots, so the labels, the
// per-slot caps and the completeness count can never drift apart.

export type AttachmentKind = "PHOTO" | "RESUME" | "CERTIFICATE" | "DOCUMENT";

export type DocumentSlot = {
  /** Stable key: the DOM id, the error key and the anchor staff link to. */
  key: string;
  kind: AttachmentKind;
  label: string;
  hint: string;
  accept: string;
  /** Optional camera hint: "environment" opens the rear camera on a phone. */
  capture?: "environment";
  /** Counts toward completeness when true. */
  required: boolean;
};

export const DOCUMENT_SLOTS: DocumentSlot[] = [
  {
    key: "photo",
    kind: "PHOTO",
    label: "Photo",
    hint: "Head and shoulders, taken on a plain background. On a phone this opens the camera.",
    accept: "image/jpeg,image/png,image/webp",
    capture: "environment",
    required: true,
  },
  {
    key: "resume",
    kind: "RESUME",
    label: "Résumé / CV",
    hint: "One page is plenty. PDF preferred; a photo of a printed CV is accepted.",
    accept: "application/pdf,image/jpeg,image/png,image/webp",
    required: true,
  },
  {
    key: "certificate-1",
    kind: "CERTIFICATE",
    label: "Latest result card or certificate",
    hint: "Your most recent marksheet, degree or training certificate.",
    accept: "application/pdf,image/jpeg,image/png,image/webp",
    required: true,
  },
  {
    key: "certificate-2",
    kind: "CERTIFICATE",
    label: "Older certificate",
    hint: "Matric or FSc marksheet, or the certificate before the latest one.",
    accept: "application/pdf,image/jpeg,image/png,image/webp",
    required: false,
  },
  {
    key: "certificate-3",
    kind: "CERTIFICATE",
    label: "Anything else",
    hint: "An award, a portfolio page, a language certificate.",
    accept: "application/pdf,image/jpeg,image/png,image/webp",
    required: false,
  },
];

/** How many files one kind may hold. Slot order decides which document fills which slot. */
export const KIND_CAP: Record<AttachmentKind, number> = {
  PHOTO: 1,
  RESUME: 1,
  CERTIFICATE: 3,
  DOCUMENT: 10,
};

export const MAX_ATTACHMENTS = 8;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

/** Education rows in the wizard and on the printed résumé. */
export const MAX_EDUCATION_ENTRIES = 4;

export function isAttachmentKind(value: unknown): value is AttachmentKind {
  return value === "PHOTO" || value === "RESUME" || value === "CERTIFICATE" || value === "DOCUMENT";
}

export type SlotFilled<T> = { slot: DocumentSlot; docs: T[] };

/**
 * Distributes documents over the checklist in slot order, so three CERTIFICATE rows land in
 * certificate-1..3 and the fourth (uploaded through the generic API) shows as an extra.
 */
export function fillSlots<T extends { kind: string; createdAt?: string | Date }>(documents: T[]): SlotFilled<T>[] {
  const seen: Record<string, number> = {};
  return DOCUMENT_SLOTS.map((slot) => {
    const index = seen[slot.kind] ?? 0;
    const docs = documents.filter((d) => d.kind === slot.kind).slice(index, index + 1);
    seen[slot.kind] = index + 1;
    return { slot, docs };
  });
}

export function documentProgress(documents: { kind: string; createdAt?: string | Date }[]): {
  have: number;
  required: number;
  complete: boolean;
  missing: string[];
} {
  const filled = fillSlots(documents);
  const requiredSlots = filled.filter((f) => f.slot.required);
  const missing = requiredSlots.filter((f) => f.docs.length === 0).map((f) => f.slot.label);
  return {
    have: requiredSlots.length - missing.length,
    required: requiredSlots.length,
    complete: missing.length === 0,
    missing,
  };
}
