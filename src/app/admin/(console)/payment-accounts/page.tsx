import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage } from "@/components/ui";
import { PaymentAccountsEditor } from "@/components/portal/admin/payment-accounts-editor";
import { allPaymentAccounts } from "@/lib/services/payment-accounts";

export const metadata: Metadata = { title: "Payment accounts · Admin" };

export default async function AdminPaymentAccountsPage() {
  await requireAdminPage("/admin/payment-accounts");
  const accounts = await allPaymentAccounts();

  return (
    <PortalPage
      title="Payment accounts"
      description="The accounts students pay fees into. These details appear on the apply form, in the confirmation email and on the student payments page."
      breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Payment accounts" }]}
    >
      <PaymentAccountsEditor initial={accounts} />
    </PortalPage>
  );
}
