-- Mentee notes can now belong to the class session they were written in.
ALTER TABLE "Feedback" ADD COLUMN "sessionId" TEXT;

CREATE INDEX "Feedback_sessionId_createdAt_idx" ON "Feedback"("sessionId", "createdAt");

ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ClassSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;
