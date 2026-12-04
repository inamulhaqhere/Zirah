// The academy's own receiving accounts, stored as one validated SystemSetting so staff can change
// where fees are paid without a deploy. A student never types an account: they read these.
import { z } from "zod";
import { divisionCodeField } from "@/lib/validation/auth";

export const paymentAccountSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and dashes."),
    label: z.string().trim().min(2, "Give this account a short name.").max(80),
    bankName: z.string().trim().min(2, "Bank name is required.").max(120),
    accountTitle: z.string().trim().min(2, "Account title is required.").max(120),
    accountNumber: z.string().trim().min(4, "Account or IBAN number is required.").max(60),
    branch: z.string().trim().max(120).default(""),
    currency: z.string().trim().min(3).max(6).default("PKR"),
    instructions: z.string().trim().max(500).default(""),
    qrAssetId: z.string().max(64).nullable().default(null),
    /// Empty means the account serves every division.
    divisions: z.array(divisionCodeField).max(2).default([]),
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().min(0).max(999).default(0),
  })
  .strict();

export const paymentAccountsSchema = z
  .object({ accounts: z.array(paymentAccountSchema).max(12, "Twelve accounts is the limit.") })
  .strict();

export type PaymentAccount = z.infer<typeof paymentAccountSchema>;
export type PaymentAccountsSetting = z.infer<typeof paymentAccountsSchema>;

export const DEFAULT_PAYMENT_ACCOUNTS: PaymentAccountsSetting = { accounts: [] };

/** Shown under every set of account details, so a fake slip request reads as wrong on sight. */
export const PAYMENT_SAFETY_LINE =
  "ZIRAH never asks you to transfer money to any account that is not listed on this page.";

export function accountsForDivision(accounts: PaymentAccount[], divisionCode: string | null | undefined): PaymentAccount[] {
  const active = accounts.filter((a) => a.isActive).sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label));
  if (!divisionCode) return active;
  return active.filter((a) => a.divisions.length === 0 || (a.divisions as string[]).includes(divisionCode));
}
