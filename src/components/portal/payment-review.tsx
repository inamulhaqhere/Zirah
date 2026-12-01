"use client";

// Staff review of a recorded payment: verify it (activates the enrollment) or reject it with a reason.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Modal, Textarea } from "@/components/ui";
import { apiSend, errorMessage } from "@/lib/client/api";

export function PaymentReview({ paymentId, status, amount }: { paymentId: string; status: string; amount: string }) {
  const router = useRouter();
  const [pending, setPending] = useState<"VERIFY" | "REJECT" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);

  if (status === "VERIFIED") return <span className="text-xs text-muted">Reviewed</span>;

  async function send(decision: "VERIFY" | "REJECT", note?: string) {
    setPending(decision);
    setError(null);
    try {
      await apiSend(`/api/admin/payments/${paymentId}`, "PATCH", { decision, reason: note });
      setConfirming(false);
      setRejectOpen(false);
      setReason("");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(null);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <span className="inline-flex flex-wrap gap-1.5">
        <Button type="button" size="sm" onClick={() => setConfirming(true)} disabled={pending !== null}>
          Verify
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={() => setRejectOpen(true)} disabled={pending !== null}>
          Reject
        </Button>
      </span>
      {error && <span className="max-w-xs text-xs text-red">{error}</span>}

      <Modal open={confirming} onClose={() => setConfirming(false)} title="Verify this payment">
        <p className="text-sm text-ink-700">
          Confirm that {amount} was received and matches the receipt or bank statement. The enrollment becomes active straight away.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>Cancel</Button>
          <Button type="button" onClick={() => void send("VERIFY")} disabled={pending !== null}>
            {pending === "VERIFY" ? "Verifying…" : "Confirm verified"}
          </Button>
        </div>
      </Modal>

      <Modal open={rejectOpen} onClose={() => setRejectOpen(false)} title="Reject this payment">
        <label className="block text-sm text-ink-700">
          <span className="mb-1 block font-medium text-ink">Reason (shown to the student and kept in the record)</span>
          <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Receipt does not match the amount received" />
        </label>
        <div className="mt-5 flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={() => setRejectOpen(false)}>Cancel</Button>
          <Button type="button" variant="danger" onClick={() => void send("REJECT", reason.trim())} disabled={pending !== null || !reason.trim()}>
            {pending === "REJECT" ? "Rejecting…" : "Reject payment"}
          </Button>
        </div>
      </Modal>
    </span>
  );
}
