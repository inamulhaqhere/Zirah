"use client";

// Admin editor for the academy's receiving accounts. Everything a student sees when a fee is due
// comes from here, so the same component also renders the safety line and a live preview.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Landmark, Plus, QrCode, Save, Trash2 } from "lucide-react";
import { Alert, Button, Card, CardBody, CardHeader, Checkbox, Field, Input, Select, Textarea } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { FileUploadButton } from "@/components/portal/file-upload-button";
import { apiSend, errorMessage } from "@/lib/client/api";
import { PAYMENT_SAFETY_LINE, type PaymentAccount } from "@/lib/validation/payment-accounts";

const DIVISIONS = [
  { code: "NATIONAL", label: "National" },
  { code: "INTERNATIONAL", label: "International" },
] as const;

function blankAccount(index: number): PaymentAccount {
  return {
    id: `account-${Date.now().toString(36)}-${index}`,
    label: "",
    bankName: "",
    accountTitle: "",
    accountNumber: "",
    branch: "",
    currency: "PKR",
    instructions: "",
    qrAssetId: null,
    divisions: [],
    isActive: true,
    sortOrder: index,
  };
}

function reindex(accounts: PaymentAccount[]): PaymentAccount[] {
  return accounts.map((a, i) => ({ ...a, sortOrder: i }));
}

export function PaymentAccountsEditor({ initial }: { initial: PaymentAccount[] }) {
  const router = useRouter();
  const toast = useToast();
  const [accounts, setAccounts] = useState<PaymentAccount[]>(initial);
  const [saving, setSaving] = useState(false);
  const [, startTransition] = useTransition();

  const dirty = JSON.stringify(accounts) !== JSON.stringify(initial);

  const patch = (id: string, next: Partial<PaymentAccount>) =>
    setAccounts((list) => list.map((a) => (a.id === id ? { ...a, ...next } : a)));

  const move = (id: string, delta: number) =>
    setAccounts((list) => {
      const from = list.findIndex((a) => a.id === id);
      const to = from + delta;
      if (from < 0 || to < 0 || to >= list.length) return list;
      const copy = [...list];
      const [item] = copy.splice(from, 1);
      copy.splice(to, 0, item);
      return reindex(copy);
    });

  async function save() {
    setSaving(true);
    try {
      await apiSend(`/api/admin/settings/payment_accounts`, "PUT", { value: { accounts: reindex(accounts) } });
      toast.push({
        tone: "success",
        title: "Payment accounts saved",
        description: accounts.some((a) => a.isActive)
          ? "Applicants and students now see these accounts."
          : "No active account: payment screens say details come with your confirmation.",
      });
      startTransition(() => router.refresh());
    } catch (err) {
      toast.push({ tone: "error", title: "Could not save", description: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Alert variant="info" title="Only these accounts are real">
        {PAYMENT_SAFETY_LINE} Staff change an account here; nothing is typed by a student.
      </Alert>

      {accounts.length === 0 && (
        <Card>
          <CardBody className="flex flex-col items-start gap-3 text-sm text-muted">
            <p>No account yet. Until you add one, the apply and payment pages ask students to request details by email.</p>
            <Button type="button" variant="secondary" size="sm" onClick={() => setAccounts([blankAccount(0)])}>
              <Plus className="size-4" aria-hidden /> Add the first account
            </Button>
          </CardBody>
        </Card>
      )}

      {accounts.map((account, index) => (
        <Card key={account.id}>
          <CardHeader
            title={account.label || `Account ${index + 1}`}
            description={`${account.bankName || "Bank not set"} · ${account.currency}`}
            actions={
              <div className="flex items-center gap-1">
                <Button type="button" variant="ghost" size="sm" aria-label="Move up" disabled={index === 0} onClick={() => move(account.id, -1)}>
                  <ArrowUp className="size-4" aria-hidden />
                </Button>
                <Button type="button" variant="ghost" size="sm" aria-label="Move down" disabled={index === accounts.length - 1} onClick={() => move(account.id, 1)}>
                  <ArrowDown className="size-4" aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove ${account.label || "account"}`}
                  onClick={() => setAccounts((list) => reindex(list.filter((a) => a.id !== account.id)))}
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </div>
            }
          />
          <CardBody className="grid gap-4 md:grid-cols-2">
            <Field label="Short name" hint="Shown as the account heading, e.g. “Main account – Meezan”." required>
              <Input value={account.label} maxLength={80} onChange={(e) => patch(account.id, { label: e.target.value })} />
            </Field>
            <Field label="Bank" required>
              <Input value={account.bankName} maxLength={120} onChange={(e) => patch(account.id, { bankName: e.target.value })} />
            </Field>
            <Field label="Account title" required>
              <Input value={account.accountTitle} maxLength={120} onChange={(e) => patch(account.id, { accountTitle: e.target.value })} />
            </Field>
            <Field label="Account number or IBAN" required>
              <Input value={account.accountNumber} maxLength={60} inputMode="text" onChange={(e) => patch(account.id, { accountNumber: e.target.value })} />
            </Field>
            <Field label="Branch" hint="Optional. Bank branch or city.">
              <Input value={account.branch} maxLength={120} onChange={(e) => patch(account.id, { branch: e.target.value })} />
            </Field>
            <Field label="Currency">
              <Select value={account.currency} onChange={(e) => patch(account.id, { currency: e.target.value })}>
                {["PKR", "USD", "GBP", "EUR", "AED", "SAR", "CAD", "AUD"].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Instructions" hint="What to write in the transfer reference, or extra steps." className="md:col-span-2">
              <Textarea rows={2} value={account.instructions} maxLength={500} onChange={(e) => patch(account.id, { instructions: e.target.value })} />
            </Field>

            <Field label="Divisions" hint="Leave both unticked to show this account everywhere." className="md:col-span-2">
              <div className="flex flex-wrap gap-6 pt-1">
                {DIVISIONS.map((division) => (
                  <Checkbox
                    key={division.code}
                    label={division.label}
                    checked={account.divisions.includes(division.code)}
                    onChange={(e) =>
                      patch(account.id, {
                        divisions: e.target.checked
                          ? [...account.divisions, division.code]
                          : account.divisions.filter((c) => c !== division.code),
                      })
                    }
                  />
                ))}
              </div>
            </Field>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-ink">QR code</span>
              {account.qrAssetId ? (
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/public/assets/${account.qrAssetId}`} alt="Account QR preview" className="size-24 rounded-lg border border-line bg-white object-contain p-1" />
                  <Button type="button" variant="secondary" size="sm" onClick={() => patch(account.id, { qrAssetId: null })}>
                    Remove
                  </Button>
                </div>
              ) : (
                <FileUploadButton
                  category="account-qr"
                  accept="image/png,image/jpeg,image/webp"
                  label="Upload QR image"
                  publicAsset
                  onUploaded={(file) => patch(account.id, { qrAssetId: file.id })}
                />
              )}
              <p className="text-xs text-muted">Shown with the details so a student can scan it in their bank app.</p>
            </div>

            <div className="flex items-end">
              <Checkbox
                label="Active"
                description="Inactive accounts stay saved but are never shown to students."
                checked={account.isActive}
                onChange={(e) => patch(account.id, { isActive: e.target.checked })}
              />
            </div>
          </CardBody>
        </Card>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" onClick={() => setAccounts((list) => [...list, blankAccount(list.length)])}>
          <Plus className="size-4" aria-hidden /> Add account
        </Button>
        <Button type="button" onClick={save} loading={saving} disabled={!dirty}>
          <Save className="size-4" aria-hidden /> {dirty ? "Save accounts" : "Saved"}
        </Button>
        {dirty && <span className="text-sm text-muted">Unsaved changes</span>}
      </div>

      {accounts.some((a) => a.isActive) && (
        <Card>
          <CardHeader title="What a student sees" description="Rendered from the first active account, exactly as on the apply and payment pages." />
          <CardBody>
            <div className="rounded-2xl border border-line bg-mist p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Landmark className="size-4" aria-hidden /> {accounts.find((a) => a.isActive)?.label}
              </div>
              <dl className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
                <div className="flex gap-2">
                  <dt className="text-muted">Bank</dt>
                  <dd className="font-medium text-ink">{accounts.find((a) => a.isActive)?.bankName}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="text-muted">Title</dt>
                  <dd className="font-medium text-ink">{accounts.find((a) => a.isActive)?.accountTitle}</dd>
                </div>
                <div className="flex gap-2 sm:col-span-2">
                  <dt className="text-muted">Number</dt>
                  <dd className="font-mono text-ink">{accounts.find((a) => a.isActive)?.accountNumber}</dd>
                </div>
              </dl>
              <p className="mt-3 flex items-start gap-2 text-xs text-muted">
                <QrCode className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {PAYMENT_SAFETY_LINE}
              </p>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
