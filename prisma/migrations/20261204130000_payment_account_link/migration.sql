-- Which academy account received a bank transfer (a `payment_accounts` setting id, no FK: the
-- account list is a JSON setting, not a table).
ALTER TABLE "PaymentRecord" ADD COLUMN "paymentAccountId" TEXT;

CREATE INDEX "PaymentRecord_paymentAccountId_idx" ON "PaymentRecord"("paymentAccountId");
