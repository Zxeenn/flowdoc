"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { TemplateSchema, Values } from "@/lib/schema";
import { DynamicForm } from "./DynamicForm";
import { DocumentPreview } from "./DocumentPreview";
import { AiPanel } from "./AiPanel";

type Props = {
  aiEnabled: boolean;
  doc: { id: string; title: string; status: string; values: Values };
  template: { name: string; schema: TemplateSchema };
};
type Busy = null | "save" | "ready" | "pdf" | "ai" | "delete";

const headers = { "content-type": "application/json" };

export function DocumentEditor({ aiEnabled, doc, template }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(doc.title);
  const [values, setValues] = useState<Values>(doc.values);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [suggestions, setSuggestions] = useState<Values>({});
  const [status, setStatus] = useState(doc.status);
  const [notes, setNotes] = useState("");
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [busy, setBusy] = useState<Busy>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(next: "draft" | "ready"): Promise<boolean> {
    setBusy(next === "ready" ? "ready" : "save"); setMsg(null);
    const res = await fetch(`/api/documents/${doc.id}`, { method: "PUT", headers, body: JSON.stringify({ title, values, status: next }) });
    const data = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) { setErrors(data.fieldErrors ?? {}); setMsg({ ok: false, text: data.error ?? "Could not save." }); return false; }
    setErrors({}); setStatus(data.document.status); setValues(data.document.values_json ?? {});
    setMsg({ ok: true, text: next === "ready" ? "Marked ready." : "Draft saved." });
    return true;
  }

  async function generate() {
    if (!(await save("ready"))) return;
    setBusy("pdf");
    const res = await fetch("/api/pdf/generate", { method: "POST", headers, body: JSON.stringify({ document_id: doc.id }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setBusy(null); setMsg({ ok: false, text: data.error ?? "PDF generation failed." }); return; }
    router.push(`/exports/${data.export_id}`);
  }

  async function suggest() {
    setBusy("ai"); setMsg(null);
    const res = await fetch("/api/ai/prefill", { method: "POST", headers, body: JSON.stringify({ document_id: doc.id, notes }) });
    const data = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) { setMsg({ ok: false, text: data.error ?? "AI request failed." }); return; }
    setSuggestions(data.suggestions ?? {});
    setMsg(Object.keys(data.suggestions ?? {}).length ? { ok: true, text: "Review the highlighted AI suggestions below." } : { ok: true, text: "The AI found nothing it was confident about. Try adding more detail." });
  }

  async function remove() {
    if (!window.confirm("Delete this document and its PDFs? This cannot be undone.")) return;
    setBusy("delete");
    const res = await fetch(`/api/documents/${doc.id}`, { method: "DELETE" });
    if (!res.ok) { setBusy(null); setMsg({ ok: false, text: "Could not delete the document." }); return; }
    router.push("/dashboard"); router.refresh();
  }

  const accept = (id: string) => { setValues((v) => ({ ...v, [id]: suggestions[id] })); dismiss(id); };
  const dismiss = (id: string) => setSuggestions((s) => { const n = { ...s }; delete n[id]; return n; });
  const acceptEmpty = () => {
    const isEmpty = (v: unknown) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);
    const applied = Object.keys(suggestions).filter((id) => isEmpty(values[id]));
    setValues((v) => ({ ...v, ...Object.fromEntries(applied.map((id) => [id, suggestions[id]])) }));
    setSuggestions((s) => Object.fromEntries(Object.entries(s).filter(([id]) => !applied.includes(id))));
  };

  const working = busy !== null;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1"><label htmlFor="title" className="label">Title <span className="font-normal text-slate-500">· {template.name} · {status}</span></label>
          <input id="title" className="input max-w-xl text-lg font-semibold" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-secondary" onClick={() => save("draft")} disabled={working}>{busy === "save" ? "Saving…" : "Save draft"}</button>
          <button className="btn btn-secondary" onClick={() => save("ready")} disabled={working}>{busy === "ready" ? "Checking…" : "Mark ready"}</button>
          <button className="btn btn-primary" onClick={generate} disabled={working}>{busy === "pdf" ? "Generating PDF…" : "Generate PDF"}</button>
        </div>
      </div>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`rounded-md p-3 text-sm ${msg.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>{msg.text}{!msg.ok && Object.keys(errors).length > 0 && ` (${Object.keys(errors).length} field${Object.keys(errors).length === 1 ? "" : "s"} need attention)`}</p>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div role="tablist" aria-label="Editor view" className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-sm">
            {(["edit", "preview"] as const).map((t) => (<button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded px-3 py-1.5 font-medium ${tab === t ? "bg-brand-600 text-white" : "text-slate-700"}`}>{t === "edit" ? "Edit" : "Preview"}</button>))}
          </div>
          {tab === "edit" ? (
            <div className="card"><DynamicForm fields={template.schema.fields} values={values} errors={errors} suggestions={suggestions} currency={template.schema.currency}
              onChange={(id, v) => setValues((s) => ({ ...s, [id]: v }))} onAccept={accept} onDismiss={dismiss} /></div>
          ) : (<DocumentPreview title={title} templateName={template.name} schema={template.schema} values={values} />)}
        </div>
        <div><AiPanel enabled={aiEnabled} notes={notes} onNotes={setNotes} busy={busy === "ai"} pending={Object.keys(suggestions).length} onSuggest={suggest} onAcceptEmpty={acceptEmpty} onDismissAll={() => setSuggestions({})} />
          <button className="btn btn-danger mt-4 w-full" onClick={remove} disabled={working}>Delete document</button></div>
      </div>
    </div>
  );
}
