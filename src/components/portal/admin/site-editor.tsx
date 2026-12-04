"use client";

// Site editor: change marketing copy, hide sections, add blocks, upload the logo.
// Everything here writes through /api/admin/content and is live on the next page load.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, History, ImagePlus, Loader2, PenLine, Plus, RotateCcw, Save, Trash2, Undo2, X } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, Select, Textarea } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { apiFetch, apiSend, errorMessage } from "@/lib/client/api";
import { BLOCK_HINTS, BLOCK_KINDS } from "@/lib/site-blocks";
import type { ContentField, PageBlockRow, RevisionRow, SiteContent } from "@/lib/services/site-content";
import { cn } from "@/components/ui/cn";

type AssetInfo = { slot: string; mimeType: string; updatedAt: string };
type Tab = "text" | "sections" | "blocks" | "brand" | "history";

const BLOCK_PAGES = [
  { value: "/", label: "Home" },
  { value: "/courses", label: "Courses" },
  { value: "/blog", label: "Blog" },
  { value: "/about", label: "About" },
  { value: "/approach", label: "Approach" },
  { value: "/contact", label: "Contact" },
  { value: "/divisions", label: "Divisions" },
  { value: "/apply", label: "Apply" },
];

const SLOTS = [
  { slot: "logo-header", label: "Header logo", hint: "Sits top-left. Use a light-background file with transparency." },
  { slot: "logo-footer", label: "Footer logo", hint: "Shown on the dark footer — a white or light logo reads best." },
  { slot: "favicon", label: "Favicon / app icon", hint: "Square PNG or SVG, at least 64×64." },
  { slot: "og-image", label: "Social share image", hint: "Shown when the site is linked on WhatsApp, LinkedIn or X. Use 1200×630." },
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
  const [editing, setEditing] = useState<{ id: string; text: string; href: string; isPublished: boolean } | null>(null);
  const [query, setQuery] = useState("");
  const [changedOnly, setChangedOnly] = useState(false);
  const [assetState, setAssetState] = useState(assets);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<SiteContent>({});
  const [revisions, setRevisions] = useState<RevisionRow[]>([]);
  const [historyBusy, setHistoryBusy] = useState<string | null>(null);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  const pending = Object.keys(drafts).filter((key) => drafts[key] !== content[key]);

  useEffect(() => {
    if (dirty.size === 0) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    void (async () => {
      try {
        const [draftResult, revisionResult] = await Promise.all([
          apiFetch<{ draft: SiteContent }>("/api/admin/content/drafts", { cache: "no-store" }),
          apiFetch<{ items: RevisionRow[] }>("/api/admin/content/revisions", { cache: "no-store" }),
        ]);
        setDrafts(draftResult.draft ?? {});
        setRevisions(revisionResult.items ?? []);
      } catch {
        // A migration that has not run yet simply means no drafts and no history.
      }
    })();
  }, []);

  async function publishDrafts() {
    setHistoryBusy("publish");
    try {
      const result = await apiSend<{ published: number }>("/api/admin/content/publish", "POST", {});
      setDrafts({});
      toast.push({ tone: "success", title: `Published ${result.published} change${result.published === 1 ? "" : "s"}`, description: "Visitors now see the new copy." });
      router.refresh();
    } catch (err) {
      toast.push({ tone: "error", title: "Could not publish", description: errorMessage(err) });
    } finally {
      setHistoryBusy(null);
    }
  }

  async function discardAllDrafts() {
    setHistoryBusy("discard");
    try {
      await apiSend("/api/admin/content/drafts", "DELETE", {});
      setDrafts({});
      toast.push({ tone: "success", title: "Drafts discarded" });
      router.refresh();
    } catch (err) {
      toast.push({ tone: "error", title: "Could not discard", description: errorMessage(err) });
    } finally {
      setHistoryBusy(null);
    }
  }

  async function restore(revision: RevisionRow) {
    setHistoryBusy(revision.id);
    try {
      await apiSend(`/api/admin/content/revisions/${revision.id}/restore`, "POST", {});
      const fresh = await fetch("/api/admin/content/revisions", { cache: "no-store" }).then((response) => response.json());
      setRevisions((fresh as { items: RevisionRow[] }).items ?? []);
      toast.push({ tone: "success", title: "Revision restored", description: "The published copy is back to that snapshot." });
      router.refresh();
    } catch (err) {
      toast.push({ tone: "error", title: "Could not restore", description: errorMessage(err) });
    } finally {
      setHistoryBusy(null);
    }
  }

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
    if (blockForm.kind !== "DIVIDER" && blockForm.text.trim().length < 2) {
      return toast.push({ tone: "error", title: "Write the block text first" });
    }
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

  async function moveBlock(row: PageBlockRow, direction: "up" | "down") {
    try {
      const result = await apiSend<{ items: PageBlockRow[] }>(`/api/admin/content/blocks/${row.id}/move`, "POST", { direction });
      setRows((prev) => {
        const others = prev.filter((item) => item.page !== row.page);
        return [...others, ...result.items].sort((a, b) => a.page.localeCompare(b.page) || a.position - b.position);
      });
      router.refresh();
    } catch (err) {
      toast.push({ tone: "error", title: "Could not reorder", description: errorMessage(err) });
    }
  }

  async function saveEdit() {
    if (!editing) return;
    try {
      const updated = await apiSend<PageBlockRow>(`/api/admin/content/blocks/${editing.id}`, "PATCH", {
        text: editing.text,
        href: editing.href.trim() || null,
        isPublished: editing.isPublished,
      });
      setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setEditing(null);
      toast.push({ tone: "success", title: "Block updated" });
      router.refresh();
    } catch (err) {
      toast.push({ tone: "error", title: "Could not update", description: errorMessage(err) });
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
    { id: "history", label: pending.length > 0 ? `Drafts & history (${pending.length})` : "Drafts & history" },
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
          <a
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-medium text-muted transition hover:border-ink/30 hover:text-ink"
          >
            <PenLine className="size-4" aria-hidden /> Edit on the page
          </a>
          {tab === "text" ? (
            <Button onClick={saveText} disabled={saving || dirty.size === 0} leftIcon={saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}>
              {dirty.size > 0 ? `Save ${dirty.size} change${dirty.size === 1 ? "" : "s"}` : "Saved"}
            </Button>
          ) : null}
        </div>
      </div>

      {pending.length > 0 && tab !== "history" ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <span className="font-semibold">
            {pending.length} unpublished draft change{pending.length === 1 ? "" : "s"} from the visual editor.
          </span>
          <span className="text-amber-900/80">Visitors still see the published copy.</span>
          <span className="ml-auto flex flex-wrap items-center gap-2">
            <a href="/preview" className="rounded-md border border-amber-400 px-2.5 py-1 text-xs font-semibold hover:bg-amber-100">
              Preview
            </a>
            <button
              type="button"
              onClick={publishDrafts}
              disabled={historyBusy !== null}
              className="rounded-md bg-amber-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-950 disabled:opacity-50"
            >
              Publish
            </button>
          </span>
        </div>
      ) : null}

      {tab === "text" ? (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-56 flex-1">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search a label or the current text…"
                aria-label="Search editable text"
              />
            </div>
            <label className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-medium text-muted">
              <input
                type="checkbox"
                checked={changedOnly}
                onChange={(e) => setChangedOnly(e.target.checked)}
                className="size-4 rounded border-border"
              />
              Only changed ({fields.filter((f) => (values[f.id] ?? "") !== f.fallback).length})
            </label>
            <span className="text-xs text-muted">
              {fields.length} editable strings across {groups.length} pages
            </span>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            {groups
              .map((group) => ({
                group,
                items: fields.filter((f) => {
                  if (f.group !== group) return false;
                  if (changedOnly && (values[f.id] ?? "") === f.fallback) return false;
                  if (!query.trim()) return true;
                  const needle = query.trim().toLowerCase();
                  return (
                    f.label.toLowerCase().includes(needle) ||
                    f.id.toLowerCase().includes(needle) ||
                    (values[f.id] ?? "").toLowerCase().includes(needle)
                  );
                }),
              }))
              .filter(({ items }) => items.length > 0)
              .map(({ group, items }) => (
                <Card key={group}>
                  <CardHeader title={group} description="Changes go live on the public site as soon as you save." />
                  <CardBody className="flex flex-col gap-4">
                    {items.map((field) => (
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
            {groups.length > 0 &&
            groups.every(
              (group) =>
                fields.filter((f) => {
                  if (f.group !== group) return false;
                  if (changedOnly && (values[f.id] ?? "") === f.fallback) return false;
                  const needle = query.trim().toLowerCase();
                  if (!needle) return true;
                  return f.label.toLowerCase().includes(needle) || f.id.toLowerCase().includes(needle) || (values[f.id] ?? "").toLowerCase().includes(needle);
                }).length === 0,
            ) ? (
              <p className="rounded-xl border border-line bg-mist px-4 py-6 text-center text-sm text-muted lg:col-span-2">
                Nothing matches {query ? `“${query}”` : "the filter"}.
              </p>
            ) : null}
          </div>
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
                    {BLOCK_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {kind.charAt(0) + kind.slice(1).toLowerCase()}
                      </option>
                    ))}
                  </Select>
                </Field>
                <p className="text-xs leading-relaxed text-muted">{BLOCK_HINTS[blockForm.kind as (typeof BLOCK_KINDS)[number]]}</p>
                <Field label={blockForm.kind === "IMAGE" ? "Caption / alt text" : "Text"} htmlFor="b-text">
                  <Textarea id="b-text" rows={blockForm.kind === "LIST" ? 6 : 4} value={blockForm.text} onChange={(e) => setBlockForm((f) => ({ ...f, text: e.target.value }))} />
                </Field>
                <Field label={blockForm.kind === "IMAGE" ? "Image URL" : "Link"} htmlFor="b-href">
                  <Input id="b-href" value={blockForm.href} onChange={(e) => setBlockForm((f) => ({ ...f, href: e.target.value }))} placeholder={blockForm.kind === "IMAGE" ? "https://…" : "/contact"} />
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
                          onClick={() => moveBlock(row, "up")}
                          className="rounded-lg p-2 text-muted transition hover:bg-mist hover:text-ink"
                          aria-label="Move block up"
                        >
                          <ArrowUp className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveBlock(row, "down")}
                          className="rounded-lg p-2 text-muted transition hover:bg-mist hover:text-ink"
                          aria-label="Move block down"
                        >
                          <ArrowDown className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing({ id: row.id, text: row.text, href: row.href ?? "", isPublished: row.isPublished })}
                          className="rounded-lg p-2 text-muted transition hover:bg-mist hover:text-ink"
                          aria-label="Edit block"
                        >
                          <PenLine className="size-4" />
                        </button>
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
                      {editing?.id === row.id ? (
                        <div className="mt-2 w-full rounded-xl border border-line bg-mist p-3">
                          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                            Text
                            <Textarea
                              rows={4}
                              value={editing.text}
                              onChange={(e) => setEditing((prev) => (prev ? { ...prev, text: e.target.value } : prev))}
                            />
                          </label>
                          <label className="mt-2 flex flex-col gap-1 text-xs font-medium text-muted">
                            {row.kind === "IMAGE" ? "Image URL" : "Link"}
                            <Input
                              value={editing.href}
                              onChange={(e) => setEditing((prev) => (prev ? { ...prev, href: e.target.value } : prev))}
                            />
                          </label>
                          <label className="mt-2 flex items-center gap-2 text-xs font-medium text-muted">
                            <input
                              type="checkbox"
                              checked={editing.isPublished}
                              onChange={(e) => setEditing((prev) => (prev ? { ...prev, isPublished: e.target.checked } : prev))}
                              className="size-4 rounded border-border"
                            />
                            Visible on the site
                          </label>
                          <div className="mt-3 flex gap-2">
                            <Button size="sm" onClick={saveEdit} leftIcon={<Check className="size-4" />}>
                              Save
                            </Button>
                            <Button size="sm" variant="secondary" onClick={() => setEditing(null)} leftIcon={<X className="size-4" />}>
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : null}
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
      {tab === "history" ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
          <Card>
            <CardHeader title="Pending drafts" description="Saved from the in-place editor. Nothing here is public yet." />
            <CardBody className="flex flex-col gap-4">
              {pending.length === 0 ? (
                <p className="text-sm text-muted">No drafts waiting. Open any page and use “Edit page” to change copy in place.</p>
              ) : (
                <>
                  <p className="text-sm text-ink">
                    <span className="font-semibold">{pending.length}</span> change{pending.length === 1 ? "" : "s"} staged.
                  </p>
                  <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto text-xs text-muted">
                    {pending.map((key) => (
                      <li key={key} className="truncate rounded border border-line bg-surface px-2 py-1 font-mono">
                        {key}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={publishDrafts}
                  disabled={historyBusy !== null || pending.length === 0}
                  leftIcon={historyBusy === "publish" ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                >
                  Publish drafts
                </Button>
                <Button
                  variant="secondary"
                  onClick={discardAllDrafts}
                  disabled={historyBusy !== null || pending.length === 0}
                  leftIcon={historyBusy === "discard" ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                >
                  Discard
                </Button>
                <a
                  href="/preview"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-medium text-muted transition hover:border-ink/30 hover:text-ink"
                >
                  <Eye className="size-4" aria-hidden /> Preview
                </a>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={`Publish history (${revisions.length})`} description="The last 20 publishes. Restore puts that snapshot back on the live site." />
            <CardBody className="p-0">
              {revisions.length === 0 ? (
                <p className="p-6 text-sm text-muted">Nothing published yet. Each publish stores a snapshot you can come back to.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {revisions.map((revision) => (
                    <li key={revision.id} className="flex flex-wrap items-center gap-3 p-4">
                      <History className="size-4 shrink-0 text-muted" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{revision.label ?? "Published snapshot"}</p>
                        <p className="text-xs text-muted">
                          {new Date(revision.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })} · {revision.keys} keys
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => restore(revision)}
                        disabled={historyBusy !== null}
                        leftIcon={historyBusy === revision.id ? <Loader2 className="size-4 animate-spin" /> : <Undo2 className="size-4" />}
                      >
                        Restore
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
