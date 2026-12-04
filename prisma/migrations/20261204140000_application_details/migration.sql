-- A richer application: city, date of birth, preferred timing, guardian contact and how the
-- applicant heard about us, plus attachments held with the application itself.
ALTER TABLE "Application" ADD COLUMN "city" TEXT;
ALTER TABLE "Application" ADD COLUMN "dateOfBirth" TIMESTAMP(3);
ALTER TABLE "Application" ADD COLUMN "preferredTiming" TEXT;
ALTER TABLE "Application" ADD COLUMN "guardianName" TEXT;
ALTER TABLE "Application" ADD COLUMN "guardianPhone" TEXT;
ALTER TABLE "Application" ADD COLUMN "heardAbout" TEXT;
ALTER TABLE "Application" ADD COLUMN "identityNumber" TEXT;

CREATE TABLE "ApplicationDocument" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'DOCUMENT',
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "bytes" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationDocument_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ApplicationDocument_applicationId_idx" ON "ApplicationDocument"("applicationId");

ALTER TABLE "ApplicationDocument" ADD CONSTRAINT "ApplicationDocument_applicationId_fkey"
    FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;
