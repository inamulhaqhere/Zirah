"use client";

// A student records their own bank transfer against one enrollment: amount,
// reference and an optional receipt. Staff verify it in Payments before the
// enrollment is marked paid.
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Paperclip } from "lucide-react";
import { Button, Field, FormMessage, Input, Textarea } from "@/components/ui";
import { FileUploadButton, type UploadedFile } from "@/components/portal/file-upload-button";
import { apiSend, errorMessage } from "@/lib/client/api";

export interface PaymentClaimFormProps {
  enrollmentId: string;
  courseTitle: string;
  balance: number;
}

export function PaymentClaimForm({ enrollmentId, courseTitle, balance }: PaymentClaimFormProps) {
  const router = useRouter();
  const [amount, setAmount] = useState(balance > 0 ? String(balance) : "");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [receipt, setReceipt] = useState<UploadedFile | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setDone(null);
    try {
      await apiSend(`/api/student/payments/${enrollmentId}`, "POST", {
        amount: Number(amount),
        reference: reference.trim() || undefined,
        notes: notes.trim() || undefined,
        receiptAssetId: receipt?.id,
      });
      setDone("Payment recorded. The academic team verifies it before your seat is confirmed.");
      setReference("");
      setNotes("");
      setReceipt(null);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" aria-label={`Record payment for ${courseTitle}`}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Amount transferred" hint={`Balance due: ${balance.toLocaleString("en-US")}`} required>
          <Input type="number" step="0.01" min="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
        </Field>
        <Field label="Bank reference" hint="Transaction ID or deposit slip number.">
          <Input value={reference} maxLength={120} onChange={(e) => setReference(e.target.value)} placeholder="e.g. 8842-1190" />
        </Field>
      </div>

      <Field label="Notes">
        <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Bank name, date of transfer, who sent it…" />
      </Field>

      <div className="flex flex-wrap items-center gap-3">
        <FileUploadButton
          category="payment-receipt"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          label={receipt ? "Replace receipt" : "Attach receipt"}
          dropzone="Drag your receipt here, or choose a file (PNG, JPG, WebP or PDF)."
          onUploaded={(file) => setReceipt(file)}
        />
        {receipt && (
          <span className="inline-flex items-center gap-2 rounded-card border border-line bg-mist px-3 py-2 text-sm text-ink">
            <Paperclip className="size-4" aria-hidden />
            <span className="max-w-56 truncate">{receipt.fileName}</span>
          </span>
        )}
      </div>

      {error && <FormMessage type="error">{error}</FormMessage>}
      {done && <FormMessage type="success">{done}</FormMessage>}

      <div>
        <Button type="submit" loading={pending} loadingText="Saving">
          Record payment
        </Button>
      </div>
    </form>
  );
}
