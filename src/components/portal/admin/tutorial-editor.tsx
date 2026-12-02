"use client";

// Block editor for tutorials: heading, paragraph, code with a language picker, image upload,
// callout and list. Saves a draft or publishes straight from the toolbar.
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Code2,
  Heading2,
  ImageIcon,
  Info,
  List,
  Loader2,
  Plus,
  Save,
  Send,
  Trash2,
  Type,
} from "lucide-react";
import { Alert, Badge, Button, ButtonLink, Card, CardBody, CardHeader, Field, Input, Select, Textarea } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { apiSend, errorMessage } from "@/lib/client/api";
import { cn } from "@/components/ui/cn";

export type EditorBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "code"; language: string; code: string; caption?: string }
  | { type: "image"; assetId: string; alt: string; caption?: string }
  | { type: "callout"; text: string }
  | { type: "list"; items: string[] };

export interface EditorTutorial {
  id: string | null;
  title: string;
  slug: string;
  excerpt: string;
  coverAssetId: string | null;
  division: "NATIONAL" | "INTERNATIONAL" | null;
  tags: string[];
  body: EditorBlock[];
  status: "DRAFT" | "PUBLISHED";
}

const LANGUAGES = ["text", "bash", "javascript", "typescript", "tsx", "python", "sql", "json", "css", "html", "prisma", "yaml"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

const blank: Record<EditorBlock["type"], () => EditorBlock> = {
  heading: () => ({ type: "heading", text: "" }),
  paragraph: () => ({ type: "paragraph", text: "" }),
  code: () => ({ type: "code", language: "text", code: "" }),
  image: () => ({ type: "image", assetId: "", alt: "" }),
  callout: () => ({ type: "callout", text: "" }),
  list: () => ({ type: "list", items: [""] }),
};

export function TutorialEditor({ initial }: { initial: EditorTutorial }) {
  const router = useRouter();
  const toast = useToast();
  const [draft, setDraft] = useState<EditorTutorial>(initial);
  const [slugTouched, setSlugTouched] = useState(initial.id !== null);
  const [tagInput, setTagInput] = useState("");
  const [pending, setPending] = useState<"draft" | "publish" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingBlock, setUploadingBlock] = useState<number | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const patch = (next: Partial<EditorTutorial>) => {
    setDirty(true);
    setDraft((current) => ({ ...current, ...next }));
  };

  const setBlock = (index: number, next: EditorBlock) => {
    setDirty(true);
    setDraft((current) => ({ ...current, body: current.body.map((block, at) => (at === index ? next : block)) }));
  };

  const moveBlock = (index: number, by: -1 | 1) => {
    const target = index + by;
    if (target < 0 || target >= draft.body.length) return;
    setDirty(true);
    setDraft((current) => {
      const body = [...current.body];
      [body[index], body[target]] = [body[target], body[index]];
      return { ...current, body };
    });
  };

  const removeBlock = (index: number) => {
    setDirty(true);
    setDraft((current) => ({ ...current, body: current.body.filter((_, at) => at !== index) }));
  };

  const addBlock = (type: EditorBlock["type"]) => {
    setDirty(true);
    setDraft((current) => ({ ...current, body: [...current.body, blank[type]()] }));
  };

  const addTag = () => {
    const tag = tagInput.trim().toLowerCase();
    if (!tag || draft.tags.includes(tag) || draft.tags.length >= 8) return;
    patch({ tags: [...draft.tags, tag] });
    setTagInput("");
  };

  async function uploadImage(file: File): Promise<string | null> {
    if (file.size > MAX_IMAGE_BYTES) {
      setError("Images must be 5 MB or smaller.");
      return null;
    }
    const form = new FormData();
    form.append("file", file);
    form.append("category", "tutorial-image");
    form.append("public", "true");
    const asset = await apiSend<{ id: string }>("/api/files", "POST", form);
    return asset.id;
  }

  async function onCover(file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploadingCover(true);
    try {
      const id = await uploadImage(file);
      if (id) patch({ coverAssetId: id });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploadingCover(false);
    }
  }

  async function onBlockImage(index: number, file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploadingBlock(index);
    try {
      const id = await uploadImage(file);
      const block = draft.body[index];
      if (id && block?.type === "image") setBlock(index, { ...block, assetId: id });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploadingBlock(null);
    }
  }

  const payload = useMemo(
    () => ({
      title: draft.title.trim(),
      slug: draft.slug.trim(),
      excerpt: draft.excerpt.trim(),
      coverAssetId: draft.coverAssetId,
      division: draft.division,
      tags: draft.tags,
      body: draft.body,
    }),
    [draft],
  );

  async function save(mode: "draft" | "publish") {
    setPending(mode);
    setError(null);
    try {
      const status = mode === "publish" ? "PUBLISHED" : "DRAFT";
      if (draft.id) {
        await apiSend(`/api/admin/tutorials/${draft.id}`, "PATCH", { ...payload, status });
      } else {
        const created = await apiSend<{ id: string }>("/api/admin/tutorials", "POST", { ...payload, status });
        setDirty(false);
        router.replace(`/admin/blog/${created.id}`);
        toast.push({ tone: "success", title: status === "PUBLISHED" ? "Tutorial published." : "Draft saved." });
        return;
      }
      setDirty(false);
      patch({ status });
      toast.push({ tone: "success", title: status === "PUBLISHED" ? "Tutorial published — it is live on /tutorials." : "Draft saved." });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(null);
    }
  }

  async function remove() {
    if (!draft.id) return;
    if (!window.confirm("Delete this tutorial? This cannot be undone.")) return;
    setPending("delete");
    setError(null);
    try {
      await apiSend(`/api/admin/tutorials/${draft.id}`, "DELETE");
      toast.push({ tone: "success", title: "Tutorial deleted." });
      router.push("/admin/blog");
    } catch (err) {
      setError(errorMessage(err));
      setPending(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        {error ? (
          <Alert variant="danger" title="Could not save">
            {error}
          </Alert>
        ) : null}

        <Card>
          <CardBody className="space-y-4">
            <Field label="Title" htmlFor="tutorial-title" required>
              <Input
                id="tutorial-title"
                value={draft.title}
                maxLength={160}
                placeholder="Build a transcript verifier in ten minutes"
                onChange={(event) => {
                  const title = event.target.value;
                  setDirty(true);
                  setDraft((current) => ({ ...current, title, slug: slugTouched ? current.slug : slugify(title) }));
                }}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="URL slug" htmlFor="tutorial-slug" hint={`Live at /tutorials/${draft.slug || "your-slug"}`}>
                <Input
                  id="tutorial-slug"
                  value={draft.slug}
                  maxLength={80}
                  onChange={(event) => {
                    setSlugTouched(true);
                    patch({ slug: slugify(event.target.value) });
                  }}
                />
              </Field>
              <Field label="Division" htmlFor="tutorial-division" hint="Optional — shown as a badge on the card.">
                <Select
                  id="tutorial-division"
                  value={draft.division ?? ""}
                  onChange={(event) => patch({ division: (event.target.value || null) as EditorTutorial["division"] })}
                >
                  <option value="">All students</option>
                  <option value="NATIONAL">National</option>
                  <option value="INTERNATIONAL">International</option>
                </Select>
              </Field>
            </div>
            <Field label="Summary" htmlFor="tutorial-excerpt" hint="One or two lines shown on the tutorials index.">
              <Textarea
                id="tutorial-excerpt"
                rows={2}
                maxLength={300}
                value={draft.excerpt}
                onChange={(event) => patch({ excerpt: event.target.value })}
              />
            </Field>
            <Field label="Tags" htmlFor="tutorial-tags" hint="Up to eight, used by the public filter.">
              <div className="flex gap-2">
                <Input
                  id="tutorial-tags"
                  value={tagInput}
                  placeholder="sql, exam-prep"
                  onChange={(event) => setTagInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === ",") {
                      event.preventDefault();
                      addTag();
                    }
                  }}
                />
                <Button type="button" variant="secondary" onClick={addTag}>
                  Add
                </Button>
              </div>
              {draft.tags.length ? (
                <span className="mt-2 flex flex-wrap gap-1">
                  {draft.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => patch({ tags: draft.tags.filter((value) => value !== tag) })}
                      className="rounded-full border border-border px-2.5 py-1 text-xs text-muted hover:border-red hover:text-red"
                    >
                      {tag} ×
                    </button>
                  ))}
                </span>
              ) : null}
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Article body"
            description={`${draft.body.length} block${draft.body.length === 1 ? "" : "s"}`}
            actions={
              <div className="flex flex-wrap gap-1.5">
                <Button type="button" size="sm" variant="ghost" leftIcon={<Type className="size-4" />} onClick={() => addBlock("paragraph")}>Text</Button>
                <Button type="button" size="sm" variant="ghost" leftIcon={<Heading2 className="size-4" />} onClick={() => addBlock("heading")}>Heading</Button>
                <Button type="button" size="sm" variant="ghost" leftIcon={<Code2 className="size-4" />} onClick={() => addBlock("code")}>Code</Button>
                <Button type="button" size="sm" variant="ghost" leftIcon={<ImageIcon className="size-4" />} onClick={() => addBlock("image")}>Image</Button>
                <Button type="button" size="sm" variant="ghost" leftIcon={<List className="size-4" />} onClick={() => addBlock("list")}>List</Button>
                <Button type="button" size="sm" variant="ghost" leftIcon={<Info className="size-4" />} onClick={() => addBlock("callout")}>Note</Button>
              </div>
            }
          />
          <CardBody className="space-y-3">
            {draft.body.length === 0 ? (
              <div className="rounded-sm border border-dashed border-border px-4 py-10 text-center">
                <p className="text-sm font-medium text-text">Nothing here yet</p>
                <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
                  Start with a paragraph, then drop in a code sample or a screenshot. Blocks render in the order below.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <Button type="button" leftIcon={<Plus className="size-4" />} onClick={() => addBlock("paragraph")}>Add a paragraph</Button>
                  <Button type="button" variant="secondary" leftIcon={<Code2 className="size-4" />} onClick={() => addBlock("code")}>Add code</Button>
                </div>
              </div>
            ) : null}

            {draft.body.map((block, index) => (
              <div key={index} className="group rounded-sm border border-border bg-surface p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted">
                    {block.type === "code" ? <Code2 className="size-3.5" /> : block.type === "image" ? <ImageIcon className="size-3.5" /> : block.type === "heading" ? <Heading2 className="size-3.5" /> : block.type === "list" ? <List className="size-3.5" /> : block.type === "callout" ? <Info className="size-3.5" /> : <Type className="size-3.5" />}
                    {block.type}
                  </span>
                  <span className="flex items-center gap-0.5">
                    <button type="button" aria-label="Move block up" onClick={() => moveBlock(index, -1)} className="grid size-8 place-items-center rounded-sm text-muted hover:bg-ink-100 hover:text-text">
                      <ArrowUp className="size-4" />
                    </button>
                    <button type="button" aria-label="Move block down" onClick={() => moveBlock(index, 1)} className="grid size-8 place-items-center rounded-sm text-muted hover:bg-ink-100 hover:text-text">
                      <ArrowDown className="size-4" />
                    </button>
                    <button type="button" aria-label="Remove block" onClick={() => removeBlock(index)} className="grid size-8 place-items-center rounded-sm text-muted hover:bg-red-50 hover:text-red">
                      <Trash2 className="size-4" />
                    </button>
                  </span>
                </div>

                {block.type === "heading" ? (
                  <Input value={block.text} placeholder="Section heading" onChange={(event) => setBlock(index, { ...block, text: event.target.value })} />
                ) : null}

                {block.type === "paragraph" ? (
                  <Textarea rows={4} value={block.text} placeholder="Explain the step in plain words." onChange={(event) => setBlock(index, { ...block, text: event.target.value })} />
                ) : null}

                {block.type === "callout" ? (
                  <Textarea rows={2} value={block.text} placeholder="A note the reader must not miss." onChange={(event) => setBlock(index, { ...block, text: event.target.value })} />
                ) : null}

                {block.type === "code" ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Select value={block.language} aria-label="Language" onChange={(event) => setBlock(index, { ...block, language: event.target.value })} className="w-40">
                        {LANGUAGES.map((language) => (
                          <option key={language} value={language}>{language}</option>
                        ))}
                      </Select>
                      <Input
                        value={block.caption ?? ""}
                        placeholder="Caption (optional)"
                        aria-label="Code caption"
                        onChange={(event) => setBlock(index, { ...block, caption: event.target.value })}
                      />
                    </div>
                    <Textarea
                      rows={8}
                      spellCheck={false}
                      value={block.code}
                      placeholder="Paste the code sample"
                      className="font-mono text-[13px] leading-6"
                      onChange={(event) => setBlock(index, { ...block, code: event.target.value })}
                    />
                  </div>
                ) : null}

                {block.type === "image" ? (
                  <div className="space-y-2">
                    {block.assetId ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/public/assets/${block.assetId}`} alt={block.alt || "Uploaded image"} className="max-h-72 w-full rounded-sm border border-border object-contain" />
                    ) : null}
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-sm border border-border px-3 text-sm text-text hover:border-accent">
                        {uploadingBlock === index ? <Loader2 className="size-4 animate-spin" /> : <ImageIcon className="size-4" />}
                        {block.assetId ? "Replace image" : "Upload image"}
                        <input type="file" accept="image/png,image/jpeg,image/webp,image/avif" className="sr-only" onChange={(event) => onBlockImage(index, event.target.files?.[0])} />
                      </label>
                      <span className="text-xs text-muted">PNG, JPEG, WebP or AVIF · up to 5 MB</span>
                    </div>
                    <Input value={block.alt} placeholder="Alt text — describe what the screenshot shows" onChange={(event) => setBlock(index, { ...block, alt: event.target.value })} />
                    <Input value={block.caption ?? ""} placeholder="Caption (optional)" onChange={(event) => setBlock(index, { ...block, caption: event.target.value })} />
                  </div>
                ) : null}

                {block.type === "list" ? (
                  <div className="space-y-2">
                    {block.items.map((item, at) => (
                      <div key={at} className="flex gap-2">
                        <Input
                          value={item}
                          placeholder={`Item ${at + 1}`}
                          onChange={(event) => setBlock(index, { ...block, items: block.items.map((value, i) => (i === at ? event.target.value : value)) })}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label="Remove item"
                          disabled={block.items.length === 1}
                          onClick={() => setBlock(index, { ...block, items: block.items.filter((_, i) => i !== at) })}
                        >
                          ×
                        </Button>
                      </div>
                    ))}
                    <Button type="button" variant="ghost" size="sm" leftIcon={<Plus className="size-4" />} onClick={() => setBlock(index, { ...block, items: [...block.items, ""] })}>
                      Add item
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}

            {draft.body.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 border-t border-border pt-3">
                <Button type="button" size="sm" variant="secondary" leftIcon={<Plus className="size-4" />} onClick={() => addBlock("paragraph")}>Paragraph</Button>
                <Button type="button" size="sm" variant="secondary" leftIcon={<Code2 className="size-4" />} onClick={() => addBlock("code")}>Code</Button>
                <Button type="button" size="sm" variant="secondary" leftIcon={<ImageIcon className="size-4" />} onClick={() => addBlock("image")}>Image</Button>
              </div>
            ) : null}
          </CardBody>
        </Card>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <Card>
          <CardHeader title="Publishing" description={draft.status === "PUBLISHED" ? "Live on the public site." : "Only staff can see drafts."} />
          <CardBody className="space-y-3">
            <div className="flex items-center justify-between rounded-sm bg-ink-50 px-3 py-2 text-sm">
              <span className="text-muted">Status</span>
              <Badge variant={draft.status === "PUBLISHED" ? "green" : "neutral"}>
                {draft.status === "PUBLISHED" ? "Published" : "Draft"}
              </Badge>
            </div>
            <div className="grid gap-2">
              <Button type="button" leftIcon={<Save className="size-4" />} loading={pending === "draft"} disabled={pending !== null} onClick={() => save("draft")}>
                Save draft
              </Button>
              <Button type="button" leftIcon={<Send className="size-4" />} variant="secondary" loading={pending === "publish"} disabled={pending !== null} onClick={() => save("publish")}>
                {draft.status === "PUBLISHED" ? "Update published" : "Publish"}
              </Button>
            </div>
            {draft.status === "PUBLISHED" && draft.slug ? (
              <ButtonLink href={`/tutorials/${draft.slug}`} variant="ghost" size="sm" className="w-full">
                View on the site
              </ButtonLink>
            ) : null}
            {dirty ? <p className="text-xs text-warning-700">Unsaved changes</p> : null}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Cover image" description="16:9 works best on the index card." />
          <CardBody className="space-y-3">
            {draft.coverAssetId ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/public/assets/${draft.coverAssetId}`} alt="Tutorial cover" className="aspect-video w-full rounded-sm border border-border object-cover" />
            ) : (
              <div className="grid aspect-video w-full place-items-center rounded-sm border border-dashed border-border text-xs text-muted">
                No cover yet
              </div>
            )}
            <label className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-border px-3 text-sm text-text hover:border-accent">
              {uploadingCover ? <Loader2 className="size-4 animate-spin" /> : <ImageIcon className="size-4" />}
              {draft.coverAssetId ? "Replace cover" : "Upload cover"}
              <input type="file" accept="image/png,image/jpeg,image/webp,image/avif" className="sr-only" onChange={(event) => onCover(event.target.files?.[0])} />
            </label>
            {draft.coverAssetId ? (
              <Button type="button" variant="ghost" size="sm" className={cn("w-full text-red-700 hover:bg-red-50")} onClick={() => patch({ coverAssetId: null })}>
                Remove cover
              </Button>
            ) : null}
          </CardBody>
        </Card>

        {draft.id ? (
          <Card>
            <CardBody>
              <Button type="button" variant="ghost" leftIcon={<Trash2 className="size-4" />} className="w-full text-red-700 hover:bg-red-50" loading={pending === "delete"} disabled={pending !== null} onClick={remove}>
                Delete tutorial
              </Button>
            </CardBody>
          </Card>
        ) : null}
      </aside>
    </div>
  );
}
