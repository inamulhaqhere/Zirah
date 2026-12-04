// The account picker rules: inactive accounts never show, an empty division list means "everywhere",
// and the setting rejects accounts that a student could not copy reliably (missing number).
import { describe, expect, it } from "vitest";
import { accountsForDivision, paymentAccountsSchema, type PaymentAccount } from "@/lib/validation/payment-accounts";

function account(overrides: Partial<PaymentAccount>): PaymentAccount {
  return {
    id: "main",
    label: "Main account",
    bankName: "Meezan Bank",
    accountTitle: "ZIRAH Academy",
    accountNumber: "PK00MEZN0000000000000000",
    branch: "",
    currency: "PKR",
    instructions: "",
    qrAssetId: null,
    divisions: [],
    isActive: true,
    sortOrder: 0,
    ...overrides,
  };
}

describe("payment accounts", () => {
  it("shows active accounts in staff order and hides inactive ones", () => {
    const accounts = [
      account({ id: "b", label: "Second", sortOrder: 2 }),
      account({ id: "a", label: "First", sortOrder: 1 }),
      account({ id: "off", label: "Closed", isActive: false }),
    ];
    expect(accountsForDivision(accounts, "NATIONAL").map((a) => a.id)).toEqual(["a", "b"]);
  });

  it("treats an empty division list as every division", () => {
    const accounts = [account({ id: "all" }), account({ id: "intl", divisions: ["INTERNATIONAL"] })];
    expect(accountsForDivision(accounts, "NATIONAL").map((a) => a.id)).toEqual(["all"]);
    expect(accountsForDivision(accounts, "INTERNATIONAL").map((a) => a.id)).toEqual(["all", "intl"]);
  });

  it("rejects an account without a number", () => {
    const parsed = paymentAccountsSchema.safeParse({ accounts: [{ ...account({}), accountNumber: "" }] });
    expect(parsed.success).toBe(false);
  });

  it("accepts an empty list, which the public pages treat as 'request details'", () => {
    expect(paymentAccountsSchema.safeParse({ accounts: [] }).success).toBe(true);
  });
});
