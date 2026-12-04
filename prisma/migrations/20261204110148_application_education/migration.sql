-- CreateTable
CREATE TABLE "ApplicationEducation" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "institute" TEXT NOT NULL,
    "qualification" TEXT NOT NULL,
    "yearFrom" INTEGER,
    "yearTo" INTEGER,
    "grade" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationEducation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ApplicationEducation_applicationId_position_idx" ON "ApplicationEducation"("applicationId", "position");

-- AddForeignKey
ALTER TABLE "ApplicationEducation" ADD CONSTRAINT "ApplicationEducation_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;
