"use client";

// Shown when the student comes back from the provider. The webhook is the source of truth, so an
// OPEN session here means "waiting for the provider to confirm" and the page re-reads itself.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { Alert } from "@/components/ui";

export interface CheckoutReturnBannerProps {
  status: "OPEN" | "COMPLETED" | "EXPIRED" | "FAILED" | "CANCELLED";
  courseTitle: string;
  amount: string;
  cancelled: boolean;
  failureReason: string | null;
}

export function CheckoutReturnBanner({ status, courseTitle, amount, cancelled, failureReason }: CheckoutReturnBannerProps) {
  const router = useRouter();

  useEffect(() => {
    if (status !== "OPEN") return;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      router.refresh();
      if (tries >= 12) clearInterval(timer);
    }, 5000);
    return () => clearInterval(timer);
  }, [status, router]);

  if (status === "COMPLETED") {
    return (
      <Alert variant="success" title="Payment received">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="size-4" aria-hidden /> {amount} for {courseTitle} is confirmed. Your seat is active and a receipt is on its way by email.
        </span>
      </Alert>
    );
  }
  if (status === "OPEN") {
    return (
      <Alert variant="info" title="Confirming your payment">
        <span className="inline-flex items-center gap-1.5">
          <Clock className="size-4" aria-hidden /> We are waiting for the payment provider to confirm {amount} for {courseTitle}. This page refreshes itself.
        </span>
      </Alert>
    );
  }
  if (cancelled) {
    return <Alert variant="info" title="Checkout cancelled">Nothing was charged. You can pay online again or record a bank transfer below.</Alert>;
  }
  return (
    <Alert variant="warning" title={status === "EXPIRED" ? "Checkout expired" : "Payment was not completed"}>
      <span className="inline-flex items-center gap-1.5">
        <XCircle className="size-4" aria-hidden /> {failureReason ?? "The checkout closed before the money was confirmed."} Nothing is due twice: start a new checkout or record a bank transfer.
      </span>
    </Alert>
  );
}
