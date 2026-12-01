"use client";

// Records an external payment (bank transfer or manual) against an enrollment, with an optional receipt upload.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Paperclip, X } from "lucide-react";
import { Button, Checkbox, Input, Select, Textarea } from "@/components/ui";
import { apiSend, errorMessage } from "@/lib/client/api";

const RECEIPT_TYPES = "image/png,image/jpeg,image/webp,application/pdf";
const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;

export function PaymentRecordForm({ enrollmentId }: { enrollmentId: string }) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("PKR");
  const [provider, setProvider] = useState("BANK_TRANSFER");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [verified, setVerified] = useState(false);
  const [receipt, setReceipt] = useState<{ id: string; fileName: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    if (file.size > MAX_RECEIPT_BYTES) {
      setError("The receipt must be 10 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("category", "payment-receipt");
      const asset = await apiSend<{ id: string; fileName: string }>("/api/files", "POST", form);
      setReceipt({ id: asset.id, fileName: asset.fileName });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setDone(null);
    try {
      await apiSend(`/api/enrollments/${enrollmentId}/payment`, "POST", {
        amount: Number(amount),
        currency: currency.trim().toUpperCase(),
        provider,
        providerReference: reference.trim(),
        notes: notes.trim() || undefined,
        receiptAssetId: receipt?.id,
        verified,
      });
      setDone(verified ? "Payment saved and verified; the enrollment is active." : "Payment saved and waiting in Payments for verification.");
      setAmount("");
      setReference("");
      setNotes("");
      setVerified(false);
      setReceipt(null);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink">Amount <span className="text-red">*</span></span>
          <Input type="number" step="0.01" min="0" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="8500" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink">Currency <span className="text-red">*</span></span>
          <Input required value={currency} maxLength={3} onChange={(e) => setCurrency(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink">Paid through</span>
          <Select value={provider} onChange={(e) => setProvider(e.target.value)}>
            <option value="BANK_TRANSFER">Bank transfer</option>
            <option value="MANUAL_RECORD">Cash / other manual</option>
          </Select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink">Bank / receipt reference <span className="text-red">*</span></span>
          <Input required value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Transaction ID or slip number" />
        </label>
      </div>

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-ink">Notes</span>
        <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Send to, bank name, date of transfer…" />
      </label>

      <div>
        <span className="mb-1 block text-sm font-medium text-ink">Receipt</span>
        {receipt ? (
          <span className="inline-flex items-center gap-2 rounded-card border border-line bg-mist px-3 py-2 text-sm text-ink">
            <Paperclip className="size-4" aria-hidden />
            <span className="max-w-56 truncate">{receipt.fileName}</span>
            <button type="button" onClick={() => setReceipt(null)} className="rounded-full p-1 text-muted hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red" aria-label="Remove receipt">
              <X className="size-4" aria-hidden />
            </button>
          </span>
        ) : (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-card border border-dashed border-line bg-white px-3 py-2 text-sm text-muted hover:border-ink hover:text-ink focus-within:ring-2 focus-within:ring-red">
            <Paperclip className="size-4" aria-hidden />
            {uploading ? "Uploading…" : "Attach slip or screenshot"}
            <input
              type="file"
              accept={RECEIPT_TYPES}
              className="sr-only"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void upload(file);
              }}
            />
          </label>
        )}
        <p className="mt-1 text-xs text-muted">PNG, JPEG, WebP or PDF, up to 10 MB. Kept private; staff open it from Payments.</p>
      </div>

      <label className="flex items-start gap-2 text-sm text-ink">
        <Checkbox checked={verified} onChange={(e) => setVerified(e.target.checked)} className="mt-0.5" />
        <span>I checked this payment against the bank statement / receipt and confirm it (activates the enrollment immediately).</span>
      </label>

      {error && <p role="alert" className="rounded-card border border-red/30 bg-red-50 px-4 py-3 text-sm text-red">{error}</p>}
      {done && <p role="status" className="rounded-card border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{done}</p>}

      <div>
        <Button type="submit" disabled={pending || uploading || !amount || !reference.trim()}>
          {pending ? "Saving…" : "Save payment record"}
        </Button>
      </div>
    </form>
  );
}
