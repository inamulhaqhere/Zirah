import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { Sparkles } from "lucide-react";
import { PortalPage, Card, CardBody, Badge } from "@/components/ui";
import { DataTable, PageLoadError } from "@/components/portal";
import { ActionButton, JsonForm } from "@/components/portal/actions";
import { load } from "@/lib/client/server";
import { formatDate } from "@/lib/client/format";

export const metadata: Metadata = { title: "AI features" };

type AiSetting = {
  key: string; isEnabled: boolean; provider: string; model: string | null;
  requiresHumanReview: boolean; apiKeyConfigured: boolean; config: Record<string, unknown>; updatedAt: string;
};

export default async function AdminAiPage() {
  await requireAdminPage("/admin/ai");
  const loaded = await load<AiSetting[]>("/api/admin/ai");
  if (!loaded.ok) return <PageLoadError title="AI settings" error={loaded.error} />;
  const data = loaded.data;
  return (
    <PortalPage title="AI features" description="Which assistants are available, on which provider, and whether a person reviews their output.">
      <div className="grid gap-4 lg:grid-cols-2">
        {data.map((setting) => (
          <Card key={setting.key}>
            <CardBody className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-full bg-mist text-brand"><Sparkles className="size-5" aria-hidden /></span>
                  <div>
                    <h2 className="font-medium text-ink">{setting.key.replace(/_/g, " ").toLowerCase()}</h2>
                    <p className="text-xs text-muted">{setting.provider} · {setting.model ?? "default model"}</p>
                  </div>
                </div>
                <Badge variant={setting.isEnabled ? "green" : "neutral"}>{setting.isEnabled ? "Enabled" : "Off"}</Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <Badge variant={setting.apiKeyConfigured ? "green" : "amber"}>{setting.apiKeyConfigured ? "API key present" : "No API key"}</Badge>
                {setting.requiresHumanReview ? <Badge variant="neutral">Human review required</Badge> : null}
                <span>updated {formatDate(setting.updatedAt)}</span>
              </div>

              <details>
                <summary className="cursor-pointer text-sm font-medium text-brand">Configure</summary>
                <div className="mt-3">
                  <JsonForm
                    path={`/api/admin/ai/${setting.key}`}
                    method="PATCH"
                    submitLabel="Save settings"
                    fields={[
                      { name: "isEnabled", label: "Enabled", type: "checkbox", defaultValue: setting.isEnabled },
                      { name: "provider", label: "Provider", type: "select", defaultValue: setting.provider, options: [
                        { value: "openai", label: "OpenAI" },
                        { value: "anthropic", label: "Anthropic" },
                        { value: "google", label: "Google" },
                        { value: "none", label: "Disabled" },
                      ] },
                      { name: "model", label: "Model", defaultValue: setting.model ?? "" },
                      { name: "config", label: "Config (JSON)", type: "json", defaultValue: JSON.stringify(setting.config, null, 2) },
                    ]}
                  />
                </div>
              </details>

              <div className="flex gap-2">
                <ActionButton
                  path={`/api/admin/ai/${setting.key}`}
                  method="PATCH"
                  body={{ isEnabled: !setting.isEnabled, provider: setting.provider, model: setting.model, requiresHumanReview: true, config: setting.config }}
                  label={setting.isEnabled ? "Turn off" : "Turn on"}
                  size="sm"
                  variant="outline"
                />
              </div>
            </CardBody>
          </Card>
        ))}
      </div>

      <Card className="mt-6">
        <CardBody>
          <DataTable<AiSetting>
            caption="AI feature summary"
            rows={data}
            rowKey={(s) => s.key}
            empty={{ title: "No AI features configured" }}
            columns={[
              { key: "key", header: "Feature", cell: (s) => s.key.replace(/_/g, " ").toLowerCase() },
              { key: "provider", header: "Provider", cell: (s) => s.provider },
              { key: "model", header: "Model", hideOnMobile: true, cell: (s) => s.model ?? "—" },
              { key: "status", header: "Status", cell: (s) => <Badge variant={s.isEnabled ? "green" : "neutral"}>{s.isEnabled ? "Enabled" : "Off"}</Badge> },
              { key: "key2", header: "Key", cell: (s) => (s.apiKeyConfigured ? "present" : "missing") },
            ]}
          />
        </CardBody>
      </Card>
    </PortalPage>
  );
}
