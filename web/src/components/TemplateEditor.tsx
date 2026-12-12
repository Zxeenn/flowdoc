"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FIELD_TYPES, FIELD_TYPE_LABELS, type Field, type FieldType, type TemplateSchema } from "@/lib/schema";
import { slugify } from "@/lib/format";

type Initial = { name: string; description: string; schema: TemplateSchema };

export function TemplateEditor({ id, initial }: { id?: string; initial?: Initial }) {
  const router = useRouter();
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [currency, setCurrency] = useState(initial?.schema.currency ?? "USD");
  const [fields, setFields] = useState<Field[]>(initial?.schema.fields ?? []);
  const [issues, setIssues] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const patch = (i: number, p: Partial<Field>) => setFields((fs) => fs.map((f, idx) => (idx === i ? { ...f, ...p } : f)));
  const move = (i: number, d: -1 | 1) => setFields((fs) => { const j = i + d; if (j < 0 || j >= fs.length) return fs; const c = [...fs]; [c[i], c[j]] = [c[j], c[i]]; return c; });
  const uniqueId = (base: string, skip = -1) => { let id = base, n = 2; while (fields.some((f, i) => i !== skip && f.id === id)) id = `${base}_${n++}`; return id; };
  const add = () => setFields((fs) => [...fs, { id: uniqueId(`field_${fs.length + 1}`), type: "text", label: "New field", required: false }]);

  function changeType(i: number, type: FieldType) {
    patch(i, { type, default: undefined, options: type === "select" ? fields[i].options ?? ["Option 1"] : undefined });
  }

  async function save() {
    setBusy(true); setIssues([]);
    const cleaned = fields.map((f) => ({
      ...f,
      placeholder: f.placeholder?.trim() || undefined,
      default: f.default === "" ? undefined : f.default,
      options: f.type === "select" ? (f.options ?? []).map((o) => o.trim()).filter(Boolean) : undefined,
    }));
    const res = await fetch(id ? `/api/templates/${id}` : "/api/templates", {
      method: id ? "PUT" : "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, description: description || undefined, schema_json: { version: 1, currency, fields: cleaned } }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setIssues(data.issues ? data.issues.map((x: { path: string; message: string }) => `${x.path ? x.path + ": " : ""}${x.message}`) : [data.error ?? "Could not save."]); setBusy(false); return; }
    router.push("/templates"); router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="card grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2"><label className="label" htmlFor="t-name">Template name</label><input id="t-name" className="input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></div>
        <div><label className="label" htmlFor="t-cur">Currency (ISO code)</label><input id="t-cur" className="input uppercase" value={currency} maxLength={3} onChange={(e) => setCurrency(e.target.value.toUpperCase())} /></div>
        <div className="sm:col-span-3"><label className="label" htmlFor="t-desc">Description</label><input id="t-desc" className="input" value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} /></div>
      </div>

      <ol className="space-y-4">
        {fields.map((f, i) => (
          <li key={i} className="card space-y-3">
            <div className="grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-5"><label className="label" htmlFor={`l${i}`}>Label</label><input id={`l${i}`} className="input" value={f.label} onChange={(e) => patch(i, { label: e.target.value })}
                onBlur={() => { if (/^field_\d+(_\d+)?$/.test(f.id) && f.label.trim()) patch(i, { id: uniqueId(slugify(f.label), i) }); }} /></div>
              <div className="sm:col-span-3"><label className="label" htmlFor={`i${i}`}>Field id</label><input id={`i${i}`} className="input font-mono text-xs" value={f.id} onChange={(e) => patch(i, { id: e.target.value })} /></div>
              <div className="sm:col-span-4"><label className="label" htmlFor={`t${i}`}>Type</label><select id={`t${i}`} className="input" value={f.type} onChange={(e) => changeType(i, e.target.value as FieldType)}>{FIELD_TYPES.map((t) => <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>)}</select></div>
            </div>
            {f.type !== "line_items" && f.type !== "signature" && (
              <div className="grid gap-3 sm:grid-cols-2">
                {f.type !== "checkbox" && f.type !== "select" && f.type !== "date" && (<div><label className="label" htmlFor={`p${i}`}>Placeholder</label><input id={`p${i}`} className="input" value={f.placeholder ?? ""} onChange={(e) => patch(i, { placeholder: e.target.value })} /></div>)}
                <div><label className="label" htmlFor={`d${i}`}>Default value</label>
                  {f.type === "checkbox" ? <label className="flex items-center gap-2 text-sm"><input id={`d${i}`} type="checkbox" checked={f.default === true} onChange={(e) => patch(i, { default: e.target.checked ? true : undefined })} /> Checked by default</label>
                  : f.type === "select" ? <select id={`d${i}`} className="input" value={String(f.default ?? "")} onChange={(e) => patch(i, { default: e.target.value || undefined })}><option value="">None</option>{(f.options ?? []).filter(Boolean).map((o) => <option key={o}>{o}</option>)}</select>
                  : f.type === "number" || f.type === "currency" ? <input id={`d${i}`} type="number" step="any" className="input" value={f.default === undefined ? "" : String(f.default)} onChange={(e) => patch(i, { default: e.target.value === "" ? undefined : Number(e.target.value) })} />
                  : <input id={`d${i}`} type={f.type === "date" ? "date" : "text"} className="input" value={typeof f.default === "string" ? f.default : ""} onChange={(e) => patch(i, { default: e.target.value })} />}
                </div>
              </div>
            )}
            {f.type === "select" && (<div><label className="label" htmlFor={`o${i}`}>Options (one per line)</label><textarea id={`o${i}`} rows={3} className="input" value={(f.options ?? []).join("\n")} onChange={(e) => patch(i, { options: e.target.value.split("\n") })} /></div>)}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {f.type !== "signature" ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.required} onChange={(e) => patch(i, { required: e.target.checked })} /> Required</label> : <span />}
              <div className="flex gap-2">
                <button type="button" className="btn btn-secondary" aria-label={`Move ${f.label} up`} onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                <button type="button" className="btn btn-secondary" aria-label={`Move ${f.label} down`} onClick={() => move(i, 1)} disabled={i === fields.length - 1}>↓</button>
                <button type="button" className="btn btn-danger" aria-label={`Remove ${f.label}`} onClick={() => setFields((fs) => fs.filter((_, idx) => idx !== i))}>Remove</button>
              </div>
            </div>
          </li>
        ))}
      </ol>
      {fields.length === 0 && <p className="card text-sm text-slate-600">No fields yet. Add your first field.</p>}
      <button type="button" className="btn btn-secondary" onClick={add}>Add field</button>

      {issues.length > 0 && <ul role="alert" className="list-disc rounded-md bg-red-50 p-3 pl-7 text-sm text-red-800">{issues.map((m, i) => <li key={i}>{m}</li>)}</ul>}
      <div className="flex gap-2"><button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save template"}</button><button className="btn btn-secondary" onClick={() => router.push("/templates")}>Cancel</button></div>
    </div>
  );
}
