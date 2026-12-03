/*
  Warnings:

  - Added the required column `updatedAt` to the `DoubtThread` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "DoubtThread" ADD COLUMN     "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "mentorId" TEXT,
ADD COLUMN     "mentorReadAt" TIMESTAMP(3),
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'OPEN',
ADD COLUMN     "studentReadAt" TIMESTAMP(3),
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "OfficeHour" ADD COLUMN     "capacity" INTEGER NOT NULL DEFAULT 6;

-- CreateTable
CREATE TABLE "OfficeHourBooking" (
    "id" TEXT NOT NULL,
    "officeHourId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'BOOKED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfficeHourBooking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttendanceAppeal" (
    "id" TEXT NOT NULL,
    "attendanceId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "requestedStatus" "AttendanceStatus" NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "reviewerNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AttendanceAppeal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OfficeHourBooking_studentId_createdAt_idx" ON "OfficeHourBooking"("studentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "OfficeHourBooking_officeHourId_studentId_key" ON "OfficeHourBooking"("officeHourId", "studentId");

-- CreateIndex
CREATE INDEX "AttendanceAppeal_status_createdAt_idx" ON "AttendanceAppeal"("status", "createdAt");

-- CreateIndex
CREATE INDEX "AttendanceAppeal_studentId_createdAt_idx" ON "AttendanceAppeal"("studentId", "createdAt");

-- CreateIndex
CREATE INDEX "DoubtThread_studentId_lastMessageAt_idx" ON "DoubtThread"("studentId", "lastMessageAt");

-- CreateIndex
CREATE INDEX "DoubtThread_mentorId_status_lastMessageAt_idx" ON "DoubtThread"("mentorId", "status", "lastMessageAt");

-- AddForeignKey
ALTER TABLE "OfficeHourBooking" ADD CONSTRAINT "OfficeHourBooking_officeHourId_fkey" FOREIGN KEY ("officeHourId") REFERENCES "OfficeHour"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfficeHourBooking" ADD CONSTRAINT "OfficeHourBooking_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceAppeal" ADD CONSTRAINT "AttendanceAppeal_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "AttendanceRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceAppeal" ADD CONSTRAINT "AttendanceAppeal_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceAppeal" ADD CONSTRAINT "AttendanceAppeal_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoubtThread" ADD CONSTRAINT "DoubtThread_mentorId_fkey" FOREIGN KEY ("mentorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
