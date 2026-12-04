"use client";

// Shared mutation controls for the mentor and admin portals: one button for simple
// actions, one config-driven form for record creation. All writes go through the REST API.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Textarea, Select, Checkbox, Modal } from "@/components/ui";
import { apiSend, errorMessage } from "@/lib/client/api";

export function ActionButton(props: {
  path: string;
  method?: "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  label: string;
  confirm?: string;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md";
  disabled?: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function run() {
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const result = await apiSend<Record<string, unknown>>(props.path, props.method ?? "POST", props.body);
      if (typeof result?.temporaryPassword === "string") setNotice(`Temporary password (shown once): ${result.temporaryPassword}`);
      if (typeof result?.inviteUrl === "string") setNotice(`Invitation link (shown once): ${result.inviteUrl}`);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
      setConfirming(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        type="button"
        variant={props.variant === "outline" ? "secondary" : props.variant ?? "secondary"}
        size={props.size ?? "sm"}
        disabled={props.disabled || pending}
        onClick={() => (props.confirm ? setConfirming(true) : void run())}
      >
        {pending ? "Working…" : props.label}
      </Button>
      {error && <span className="max-w-xs text-xs text-red">{error}</span>}
      {notice && <span className="max-w-md break-all rounded-card border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-800">{notice}</span>}
      <Modal open={confirming} onClose={() => setConfirming(false)} title={props.label}>
        <p className="text-sm text-ink-700">{props.confirm}</p>
        <div className="mt-5 flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>Cancel</Button>
          <Button type="button" onClick={() => void run()} disabled={pending}>{pending ? "Working…" : "Confirm"}</Button>
        </div>
      </Modal>
    </span>
  );
}

export interface FieldDef {
  name: string;
  label: string;
  type?: "text" | "email" | "password" | "number" | "textarea" | "select" | "checkbox" | "datetime" | "date" | "json" | "list";
  options?: { value: string; label: string }[];
  required?: boolean;
  placeholder?: string;
  help?: string;
  defaultValue?: string | number | boolean;
  step?: string;
}

export function JsonForm(props: {
  path: string;
  method?: "POST" | "PATCH" | "PUT";
  fields: FieldDef[];
  submitLabel: string;
  title?: string;
  intro?: string;
  onSuccess?: (message: string) => void;
  successText?: string;
}) {
  const router = useRouter();
  const initial: Record<string, string | number | boolean> = {};
  for (const field of props.fields) initial[field.name] = field.defaultValue ?? (field.type === "checkbox" ? false : "");
  const [values, setValues] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setDone(null);
    const body: Record<string, unknown> = {};
    for (const field of props.fields) {
      const value = values[field.name];
      if (field.type === "checkbox") { body[field.name] = Boolean(value); continue; }
      if (value === "" || value === undefined) continue;
      if (field.type === "number") body[field.name] = Number(value);
      else if (field.type === "datetime") body[field.name] = new Date(String(value)).toISOString();
      else if (field.type === "json") {
        try {
          body[field.name] = JSON.parse(String(value));
        } catch {
          setError(`${field.label} must be valid JSON.`);
          setPending(false);
          return;
        }
      } else if (field.type === "list") body[field.name] = String(value).split("\n").map((line) => line.trim()).filter(Boolean);
      else body[field.name] = value;
    }
    try {
      const result = await apiSend<Record<string, unknown>>(props.path, props.method ?? "POST", body);
      const message = typeof result?.temporaryPassword === "string"
        ? `Saved. Temporary password: ${result.temporaryPassword} (share it securely; it is shown once).`
        : typeof result?.inviteUrl === "string"
          ? `Invitation link (share it securely; it is shown once): ${result.inviteUrl}`
          : typeof result?.resetUrl === "string"
          ? `Saved. Reset link: ${result.resetUrl}`
          : props.successText ?? "Saved.";
      setDone(message);
      props.onSuccess?.(message);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {props.title && <h3 className="font-semibold text-ink">{props.title}</h3>}
      {props.intro && <p className="text-sm text-muted">{props.intro}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {props.fields.map((field) => {
          const value = values[field.name];
          const label = (
            <span className="mb-1 block text-sm font-medium text-ink">
              {field.label}{field.required && <span className="text-red"> *</span>}
            </span>
          );
          const common = {
            id: `f-${field.name}`,
            required: field.required,
            placeholder: field.placeholder,
          };
          return (
            <div key={field.name} className={["textarea", "json", "list"].includes(field.type ?? "") ? "sm:col-span-2" : ""}>
              <label htmlFor={common.id} className="block">
                {label}
              </label>
              {field.type === "textarea" || field.type === "json" || field.type === "list" ? (
                <Textarea {...common} rows={3} value={String(value)} onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))} />
              ) : field.type === "select" ? (
                <Select {...common} value={String(value)} onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}>
                  {!field.options?.some((option) => option.value === "") && <option value="">Select…</option>}
                  {field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </Select>
              ) : field.type === "checkbox" ? (
                <Checkbox checked={Boolean(value)} onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.checked }))} aria-label={field.label} />
              ) : (
                <Input
                  {...common}
                  type={field.type === "datetime" ? "datetime-local" : field.type === "number" ? "number" : field.type ?? "text"}
                  step={field.step}
                  value={String(value)}
                  onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
                />
              )}
              {field.help && <p className="mt-1 text-xs text-muted">{field.help}</p>}
            </div>
          );
        })}
      </div>
      {error && <p role="alert" className="rounded-card border border-red/30 bg-red-50 px-4 py-3 text-sm text-red">{error}</p>}
      {done && <p role="status" className="break-all rounded-card border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{done}</p>}
      <div>
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : props.submitLabel}</Button>
      </div>
    </form>
  );
}
