"use client";
import type { Field, LineItem, Values } from "@/lib/schema";
import { lineItemsTotal } from "@/lib/schema";
import { displayValue, formatMoney, normalizeInputNumber } from "@/lib/format";

type Props = {
  fields: Field[];
  values: Values;
  errors: Record<string, string>;
  suggestions: Values;
  currency: string;
  onChange: (id: string, value: unknown) => void;
  onAccept: (id: string) => void;
  onDismiss: (id: string) => void;
};

export function DynamicForm({ fields, ...rest }: Props) {
  return <div className="space-y-5">{fields.map((f) => <FieldRow key={f.id} field={f} {...rest} />)}</div>;
}

function FieldRow({ field, values, errors, suggestions, currency, onChange, onAccept, onDismiss }: Omit<Props, "fields"> & { field: Field }) {
  const id = `f-${field.id}`;
  const errId = `${id}-err`;
  const err = errors[field.id];
  const value = values[field.id];
  const a11y = { id, "aria-invalid": err ? true : undefined, "aria-describedby": err ? errId : undefined, "aria-required": field.required || undefined } as const;
  const str = typeof value === "string" ? value : "";
  const numStr = normalizeInputNumber(value);
  const suggestion = suggestions[field.id];

  let control: React.ReactNode;
  switch (field.type) {
    case "text": control = <input {...a11y} type="text" className="input" placeholder={field.placeholder} value={str} onChange={(e) => onChange(field.id, e.target.value)} />; break;
    case "textarea": control = <textarea {...a11y} rows={4} className="input" placeholder={field.placeholder} value={str} onChange={(e) => onChange(field.id, e.target.value)} />; break;
    case "number": control = <input {...a11y} type="number" step="any" inputMode="decimal" className="input" placeholder={field.placeholder} value={numStr} onChange={(e) => onChange(field.id, e.target.value === "" ? undefined : Number(e.target.value))} />; break;
    case "currency": control = (
      <div className="flex items-center gap-2"><span className="text-sm text-slate-500" aria-hidden>{currency}</span>
        <input {...a11y} type="number" step="0.01" min="0" inputMode="decimal" className="input" placeholder={field.placeholder} value={numStr} onChange={(e) => onChange(field.id, e.target.value === "" ? undefined : Number(e.target.value))} /></div>); break;
    case "date": control = <input {...a11y} type="date" className="input" value={str} onChange={(e) => onChange(field.id, e.target.value)} />; break;
    case "select": control = (
      <select {...a11y} className="input" value={str} onChange={(e) => onChange(field.id, e.target.value)}>
        <option value="">Select…</option>{field.options?.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>); break;
    case "checkbox": control = (
      <label className="flex items-center gap-2 text-sm"><input {...a11y} type="checkbox" className="h-4 w-4" checked={value === true} onChange={(e) => onChange(field.id, e.target.checked)} />
        <span>{field.label}{field.required && <span aria-hidden className="text-red-600"> *</span>}</span></label>); break;
    case "line_items": control = <LineItemsEditor field={field} items={Array.isArray(value) ? (value as LineItem[]) : []} currency={currency} onChange={(v) => onChange(field.id, v)} describedBy={err ? errId : undefined} />; break;
    case "signature": control = <div className="rounded-md border border-dashed border-slate-300 p-3 text-sm text-slate-500">A signature line will be printed on the PDF for signing by hand.</div>; break;
  }

  return (
    <div>
      {field.type !== "checkbox" && (
        <label htmlFor={field.type === "line_items" || field.type === "signature" ? undefined : id} className="label">
          {field.label}{field.required && <span aria-hidden className="text-red-600"> *</span>}{field.required && <span className="sr-only"> (required)</span>}
        </label>
      )}
      {control}
      {err && <p id={errId} role="alert" className="mt-1 text-sm text-red-700">{err}</p>}
      {suggestion !== undefined && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-sm">
          <span className="rounded bg-amber-200 px-1.5 py-0.5 text-xs font-semibold text-amber-900">AI suggested</span>
          <span className="min-w-0 flex-1 break-words">{displayValue(field, suggestion, currency)}</span>
          <button type="button" className="btn btn-secondary !px-2 !py-1 text-xs" onClick={() => onAccept(field.id)}>Accept</button>
          <button type="button" className="btn btn-secondary !px-2 !py-1 text-xs" onClick={() => onDismiss(field.id)}>Dismiss</button>
        </div>
      )}
    </div>
  );
}

function LineItemsEditor({ field, items, currency, onChange, describedBy }: { field: Field; items: LineItem[]; currency: string; onChange: (v: LineItem[]) => void; describedBy?: string }) {
  const update = (i: number, patch: Partial<LineItem>) => onChange(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  const toNum = (s: string) => (s === "" ? 0 : Number(s));
  return (
    <div role="group" aria-label={field.label} aria-describedby={describedBy} className="space-y-2">
      {items.length === 0 && <p className="text-sm text-slate-500">No items yet.</p>}
      {items.map((it, i) => (
        <div key={i} className="grid grid-cols-12 gap-2">
          <input aria-label={`Item ${i + 1} description`} className="input col-span-12 sm:col-span-5 lg:col-span-6" placeholder="Description" value={it.description} onChange={(e) => update(i, { description: e.target.value })} />
          <input aria-label={`Item ${i + 1} quantity`} type="number" min="0" step="any" className="input col-span-4 sm:col-span-2" placeholder="Qty" value={normalizeInputNumber(it.quantity)} onChange={(e) => update(i, { quantity: toNum(e.target.value) })} />
          <input aria-label={`Item ${i + 1} unit price`} type="number" min="0" step="0.01" className="input col-span-5 sm:col-span-4 lg:col-span-3" placeholder="Unit price" value={normalizeInputNumber(it.unit_price)} onChange={(e) => update(i, { unit_price: toNum(e.target.value) })} />
          <button type="button" aria-label={`Remove item ${i + 1}`} className="btn btn-secondary col-span-3 sm:col-span-1 !px-2" onClick={() => onChange(items.filter((_, idx) => idx !== i))}>✕</button>
        </div>
      ))}
      <div className="flex items-center justify-between">
        <button type="button" className="btn btn-secondary" onClick={() => onChange([...items, { description: "", quantity: 1, unit_price: 0 }])}>Add item</button>
        <p className="text-sm font-medium">Total: {formatMoney(lineItemsTotal(items), currency)}</p>
      </div>
    </div>
  );
}
