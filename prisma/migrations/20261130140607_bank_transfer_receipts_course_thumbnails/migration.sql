-- AlterEnum
ALTER TYPE "PaymentProvider" ADD VALUE 'BANK_TRANSFER';

-- AlterTable
ALTER TABLE "PaymentRecord" ADD COLUMN     "receiptAssetId" TEXT,
ADD COLUMN     "verifiedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "CourseThumbnail" (
    "courseId" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "bytes" BYTEA NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseThumbnail_pkey" PRIMARY KEY ("courseId")
);

-- CreateIndex
CREATE INDEX "PaymentRecord_receiptAssetId_idx" ON "PaymentRecord"("receiptAssetId");

-- AddForeignKey
ALTER TABLE "PaymentRecord" ADD CONSTRAINT "PaymentRecord_receiptAssetId_fkey" FOREIGN KEY ("receiptAssetId") REFERENCES "FileAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseThumbnail" ADD CONSTRAINT "CourseThumbnail_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
