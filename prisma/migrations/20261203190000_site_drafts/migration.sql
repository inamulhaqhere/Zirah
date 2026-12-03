-- Visual editor: unpublished drafts and restorable publish history.

CREATE TABLE "SiteDraft" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteDraft_pkey" PRIMARY KEY ("key")
);

ALTER TABLE "SiteDraft" ADD CONSTRAINT "SiteDraft_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "SiteRevision" (
    "id" TEXT NOT NULL,
    "label" TEXT,
    "snapshot" JSONB NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SiteRevision_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SiteRevision_createdAt_idx" ON "SiteRevision"("createdAt");

ALTER TABLE "SiteRevision" ADD CONSTRAINT "SiteRevision_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
