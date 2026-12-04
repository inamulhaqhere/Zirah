-- AlterTable
ALTER TABLE "Application" ADD COLUMN     "uploadTokenHash" TEXT;

-- AlterTable
ALTER TABLE "ApplicationDocument" ADD COLUMN     "reviewNote" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedById" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Application_uploadTokenHash_key" ON "Application"("uploadTokenHash");

-- CreateIndex
CREATE INDEX "ApplicationDocument_reviewedById_idx" ON "ApplicationDocument"("reviewedById");

-- AddForeignKey
ALTER TABLE "ApplicationDocument" ADD CONSTRAINT "ApplicationDocument_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

