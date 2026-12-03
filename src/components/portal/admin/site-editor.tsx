"use client";

// Site editor: change marketing copy, hide sections, add blocks, upload the logo.
// Everything here writes through /api/admin/content and is live on the next page load.
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ImagePlus, Loader2, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, Select, Textarea } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { apiSend, errorMessage } from "@/lib/client/api";
import type { ContentField, PageBlockRow, SiteContent } from "@/lib/services/site-content";
import { cn } from "@/components/ui/cn";

type AssetInfo = { slot: string; mimeType: string; updatedAt: string };
type Tab = "text" | "sections" | "blocks" | "brand";

const BLOCK_PAGES = [
  { value: "/", label: "Home" },
  { value: "/courses", label: "Courses" },
  { value: "/blog", label: "Blog" },
  { value: "/about", label: "About" },
  { value: "/contact", label: "Contact" },
  { value: "/divisions", label: "Divisions" },
];

const SLOTS = [
  { slot: "logo-header", label: "Header logo", hint: "Sits top-left. Use a light-background file with transparency." },
  { slot: "logo-footer", label: "Footer logo", hint: "Shown on the dark footer — a white or light logo reads best." },
  { slot: "favicon", label: "Favicon / app icon", hint: "Square PNG or SVG, at least 64×64." },
];

export function SiteEditor({
  fields,
  content,
  sections,
  hidden,
  blocks,
  assets,
}: {
  fields: ContentField[];
  content: SiteContent;
  sections: { page: string; pageLabel: string; sections: { id: string; label: string }[] }[];
  hidden: string[];
  blocks: PageBlockRow[];
  assets: AssetInfo[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("text");
  const [values, setValues] = useState<SiteContent>(content);
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [rows, setRows] = useState(blocks);
  const [hiddenSet, setHiddenSet] = useState(new Set(hidden));
  const [blockForm, setBlockForm] = useState({ page: "/", kind: "PARAGRAPH", text: "", href: "" });
  const [blockBusy, setBlockBusy] = useState(false);
  const [assetState, setAssetState] = useState(assets);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  const set = (id: string, value: string) => {
    setValues((prev) => ({ ...prev, [id]: value }));
    setDirty((prev) => new Set(prev).add(id));
  };

  async function saveText() {
    if (dirty.size === 0) return toast.push({ tone: "info", title: "Nothing to save yet" });
    setSaving(true);
    try {
      const payload = Object.fromEntries([...dirty].map((id) => [id, values[id] ?? ""]));
      const saved = await apiSend<SiteContent>("/api/admin/content", "PUT", { values: payload });
      setValues(saved);
      setDirty(new Set());
      toast.push({ tone: "success", title: "Site text updated", description: "Reload the public page to see it." });
      router.refresh();
    } catch (err) {
      toast.push({ tone: "error", title: "Could not save", description: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  function resetField(field: ContentField) {
    set(field.id, field.fallback);
  }

  async function toggleSection(page: string, section: string, visible: boolean) {
    const key = `section.${page}.${section}`;
    try {
      await apiSend("/api/admin/content/sections", "PUT", { page, section, visible });
      setHiddenSet((prev) => {
        const next = new Set(prev);
        if (visible) next.delete(key);
        else next.add(key);
        return next;
      });
      toast.push({ tone: "success", title: visible ? "Section shown" : "Section hidden", description: "Live on the next page load." });
      router.refresh();
    } catch (err) {
      toast.push({ tone: "error", title: "Could not change the section", description: errorMessage(err) });
    }
  }

  async function addBlock(event: React.FormEvent) {
    event.preventDefault();
    if (blockForm.text.trim().length < 2) return toast.push({ tone: "error", title: "Write the block text first" });
    setBlockBusy(true);
    try {
      const created = await apiSend<PageBlockRow>("/api/admin/content/blocks", "POST", {
        page: blockForm.page,
        kind: blockForm.kind,
        text: blockForm.text,
        href: blockForm.href.trim() || null,
      });
      setRows((prev) => [...prev, created]);
      setBlockForm((f) => ({ ...f, text: "", href: "" }));
      toast.push({ tone: "success", title: "Block added", description: `Appears at the end of ${blockForm.page}.` });
      router.refresh();
    } catch (err) {
      toast.push({ tone: "error", title: "Could not add the block", description: errorMessage(err) });
    } finally {
      setBlockBusy(false);
    }
  }

  async function patchBlock(row: PageBlockRow, data: Partial<PageBlockRow>) {
    try {
      const updated = await apiSend<PageBlockRow>(`/api/admin/content/blocks/${row.id}`, "PATCH", data);
      setRows((prev) => prev.map((r) => (r.id === row.id ? updated : r)));
      router.refresh();
    } catch (err) {
      toast.push({ tone: "error", title: "Could not update", description: errorMessage(err) });
    }
  }

  async function deleteBlock(row: PageBlockRow) {
    try {
      await apiSend(`/api/admin/content/blocks/${row.id}`, "DELETE");
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      toast.push({ tone: "success", title: "Block removed" });
      router.refresh();
    } catch (err) {
      toast.push({ tone: "error", title: "Could not remove", description: errorMessage(err) });
    }
  }

  async function uploadAsset(slot: string, file: File) {
    if (file.size > 3 * 1024 * 1024) return toast.push({ tone: "error", title: "Too large", description: "Brand files are limited to 3 MB." });
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    setUploadingSlot(slot);
    try {
      const saved = await apiSend<{ slot: string; updatedAt: string }>(`/api/admin/content/assets/${slot}`, "POST", { dataUrl });
      setAssetState((prev) => [...prev.filter((a) => a.slot !== slot), { slot, mimeType: file.type, updatedAt: saved.updatedAt }]);
      toast.push({ tone: "success", title: "Brand file updated", description: "The public site uses it on the next load." });
      router.refresh();
    } catch (err) {
      toast.push({ tone: "error", title: "Upload failed", description: errorMessage(err) });
    } finally {
      setUploadingSlot(null);
    }
  }

  async function removeAsset(slot: string) {
    try {
      await apiSend(`/api/admin/content/assets/${slot}`, "DELETE");
      setAssetState((prev) => prev.filter((a) => a.slot !== slot));
      toast.push({ tone: "success", title: "Reverted to the built-in logo" });
      router.refresh();
    } catch (err) {
      toast.push({ tone: "error", title: "Could not remove", description: errorMessage(err) });
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "text", label: "Text" },
    { id: "sections", label: "Sections" },
    { id: "blocks", label: "Blocks" },
    { id: "brand", label: "Logo & brand" },
  ];

  const groups = [...new Set(fields.map((f) => f.group))];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Site editor sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "rounded-full border px-4 py-2 text-sm font-medium transition",
              tab === t.id ? "border-ink bg-ink text-white" : "border-line bg-surface text-muted hover:border-ink/30 hover:text-ink"
            )}
          >
            {t.label}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2">
          {tab === "text" ? (
            <Button onClick={saveText} disabled={saving || dirty.size === 0} leftIcon={saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}>
              {dirty.size > 0 ? `Save ${dirty.size} change${dirty.size === 1 ? "" : "s"}` : "Saved"}
            </Button>
          ) : null}
        </div>
      </div>

      {tab === "text" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {groups.map((group) => (
            <Card key={group}>
              <CardHeader title={group} description="Changes go live on the public site as soon as you save." />
              <CardBody className="flex flex-col gap-4">
                {fields
                  .filter((f) => f.group === group)
                  .map((field) => (
                    <Field key={field.id} label={field.label} htmlFor={`c-${field.id}`} hint={field.hint}>
                      <div className="flex items-start gap-2">
                        {field.multiline ? (
                          <Textarea id={`c-${field.id}`} rows={3} value={values[field.id] ?? ""} onChange={(e) => set(field.id, e.target.value)} />
                        ) : (
                          <Input id={`c-${field.id}`} value={values[field.id] ?? ""} onChange={(e) => set(field.id, e.target.value)} />
                        )}
                        <button
                          type="button"
                          onClick={() => resetField(field)}
                          title="Reset to the original text"
                          aria-label={`Reset ${field.label}`}
                          className="mt-0.5 rounded-lg p-2 text-muted transition hover:bg-mist hover:text-ink"
                        >
                          <RotateCcw className="size-4" />
                        </button>
                      </div>
                    </Field>
                  ))}
              </CardBody>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === "sections" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {sections.map((group) => (
            <Card key={group.page}>
              <CardHeader title={group.pageLabel} description="Hide a section without deleting anything — turn it back on any time." />
              <CardBody className="flex flex-col divide-y divide-line p-0">
                {group.sections.map((section) => {
                  const key = `section.${group.page}.${section.id}`;
                  const visible = !hiddenSet.has(key);
                  return (
                    <div key={section.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <p className="text-sm font-medium text-ink">{section.label}</p>
                        <p className="text-xs text-muted">{visible ? "Visible on the site" : "Hidden from the site"}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={visible ? "green" : "neutral"}>{visible ? "shown" : "hidden"}</Badge>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => toggleSection(group.page, section.id, !visible)}
                          leftIcon={visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        >
                          {visible ? "Hide" : "Show"}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </CardBody>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === "blocks" ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:items-start">
          <Card>
            <CardHeader title="Add a block" description="Extra text or a call to action at the end of a public page." />
            <CardBody>
              <form onSubmit={addBlock} className="flex flex-col gap-4">
                <Field label="Page" htmlFor="b-page">
                  <Select id="b-page" value={blockForm.page} onChange={(e) => setBlockForm((f) => ({ ...f, page: e.target.value }))}>
                    {BLOCK_PAGES.map((p) => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Type" htmlFor="b-kind">
                  <Select id="b-kind" value={blockForm.kind} onChange={(e) => setBlockForm((f) => ({ ...f, kind: e.target.value }))}>
                    <option value="PARAGRAPH">Paragraph</option>
                    <option value="HEADING">Heading</option>
                    <option value="NOTICE">Notice</option>
                    <option value="CTA">Call to action</option>
                  </Select>
                </Field>
                <Field label="Text" htmlFor="b-text" required>
                  <Textarea id="b-text" rows={4} value={blockForm.text} onChange={(e) => setBlockForm((f) => ({ ...f, text: e.target.value }))} />
                </Field>
                <Field label="Link (CTA only)" htmlFor="b-href">
                  <Input id="b-href" value={blockForm.href} onChange={(e) => setBlockForm((f) => ({ ...f, href: e.target.value }))} placeholder="/contact" />
                </Field>
                <Button type="submit" disabled={blockBusy} leftIcon={blockBusy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}>
                  Add block
                </Button>
              </form>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={`Blocks (${rows.length})`} description="Ordered by page, then position." />
            <CardBody className="p-0">
              {rows.length === 0 ? (
                <p className="p-6 text-sm text-muted">No blocks yet. Add one and it appears at the bottom of that page.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {rows.map((row) => (
                    <li key={row.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="blue">{row.kind.toLowerCase()}</Badge>
                          <span className="text-xs font-medium text-muted">{row.page}</span>
                          {!row.isPublished ? <Badge variant="neutral">hidden</Badge> : null}
                        </div>
                        <p className="mt-1 line-clamp-3 text-sm text-ink">{row.text}</p>
                        {row.href ? <p className="mt-1 text-xs text-muted">→ {row.href}</p> : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => patchBlock(row, { isPublished: !row.isPublished })}
                          className="rounded-lg p-2 text-muted transition hover:bg-mist hover:text-ink"
                          aria-label={row.isPublished ? "Hide block" : "Show block"}
                        >
                          {row.isPublished ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBlock(row)}
                          className="rounded-lg p-2 text-muted transition hover:bg-red-50 hover:text-red-700"
                          aria-label="Delete block"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      ) : null}

      {tab === "brand" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {SLOTS.map((slot) => {
            const asset = assetState.find((a) => a.slot === slot.slot);
            return (
              <Card key={slot.slot}>
                <CardHeader title={slot.label} description={slot.hint} />
                <CardBody className="flex flex-col gap-4">
                  <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-line bg-mist p-3">
                    {asset ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/site-assets/${slot.slot}?v=${new Date(asset.updatedAt).getTime()}`} alt="" className="max-h-16 max-w-full object-contain" />
                    ) : (
                      <span className="text-xs text-muted">Using the built-in mark</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => fileInputs.current[slot.slot]?.click()}
                      disabled={uploadingSlot === slot.slot}
                      leftIcon={uploadingSlot === slot.slot ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
                    >
                      {asset ? "Replace" : "Upload"}
                    </Button>
                    {asset ? (
                      <Button size="sm" variant="ghost" onClick={() => removeAsset(slot.slot)} leftIcon={<RotateCcw className="size-4" />}>
                        Reset
                      </Button>
                    ) : null}
                  </div>
                  <input
                    ref={(node) => {
                      fileInputs.current[slot.slot] = node;
                    }}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="sr-only"
                    aria-label={`Upload ${slot.label}`}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void uploadAsset(slot.slot, file);
                    }}
                  />
                </CardBody>
              </Card>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
