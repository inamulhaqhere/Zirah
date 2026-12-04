// Reading and saving the academy's receiving accounts. The value lives in SystemSetting, so a change
// is audited like every other setting and a rollback is a setting edit rather than a migration.
import { paymentAccountsSchema, type PaymentAccount, type PaymentAccountsSetting } from "@/lib/validation/payment-accounts";
import { readSetting, updateSetting } from "@/lib/services/admin-settings";
import type { ClientInfo } from "@/lib/api/request";
import type { SessionUser } from "@/lib/rbac/guard";

export const PAYMENT_ACCOUNTS_KEY = "payment_accounts";

/** Every account, inactive ones included: only the admin editor may show these. */
export async function allPaymentAccounts(): Promise<PaymentAccount[]> {
  const parsed = paymentAccountsSchema.safeParse(await readSetting(PAYMENT_ACCOUNTS_KEY));
  const accounts = parsed.success ? parsed.data.accounts : [];
  return [...accounts].sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label));
}

/** Active accounts a public page may show, ordered the way staff arranged them. */
export async function listPaymentAccounts(): Promise<PaymentAccount[]> {
  return (await allPaymentAccounts()).filter((a) => a.isActive);
}

export async function paymentAccountsForDivision(divisionCode: string | null | undefined): Promise<PaymentAccount[]> {
  const active = await listPaymentAccounts();
  if (!divisionCode) return active;
  return active.filter((a) => a.divisions.length === 0 || (a.divisions as string[]).includes(divisionCode));
}

export async function savePaymentAccounts(actor: SessionUser, value: PaymentAccountsSetting, info: ClientInfo) {
  return updateSetting(actor, PAYMENT_ACCOUNTS_KEY, value, info);
}
