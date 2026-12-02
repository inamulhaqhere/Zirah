import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage } from "@/components/ui";
import { PageLoadError } from "@/components/portal";
import { CertificateTemplateEditor, type CertificateTemplateValue } from "@/components/portal/admin/certificate-template-editor";
import { load } from "@/lib/client/server";
import { DEFAULT_CERTIFICATE_TEMPLATE, certificateTemplateSchema } from "@/lib/validation/admin";

export const metadata: Metadata = { title: "Certificate template" };

interface SettingRow {
  key: string;
  value: unknown;
}

export default async function CertificateTemplatePage() {
  await requireAdminPage("/admin/certificates/template");
  const loaded = await load<SettingRow[]>("/api/admin/settings");
  if (!loaded.ok) return <PageLoadError title="Certificate template" error={loaded.error} />;

  const stored = loaded.data.find((row) => row.key === "certificate_template")?.value;
  const parsed = certificateTemplateSchema.safeParse(stored);
  const initial: CertificateTemplateValue = parsed.success ? parsed.data : DEFAULT_CERTIFICATE_TEMPLATE;

  return (
    <PortalPage
      title="Certificate template"
      description="Change what every certificate says and how it looks. The preview updates as you type; nothing is issued until you save."
      actions={
        <Link
          href="/admin/certificates"
          className="inline-flex h-10 items-center gap-2 rounded-control border border-line bg-white px-3 text-sm font-medium text-ink transition-colors hover:bg-mist focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <ArrowLeft className="size-4" aria-hidden /> All certificates
        </Link>
      }
    >
      <CertificateTemplateEditor initial={initial} />
    </PortalPage>
  );
}
