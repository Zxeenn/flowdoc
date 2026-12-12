import type { LineItem, TemplateSchema, Values } from "@/lib/schema";
import { lineItemsTotal } from "@/lib/schema";
import { displayValue, formatMoney, normalizeInputNumber } from "@/lib/format";

export function DocumentPreview({ title, templateName, schema, values }: { title: string; templateName: string; schema: TemplateSchema; values: Values }) {
  return (
    <article aria-label="Document preview" className="rounded-lg border border-slate-300 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-xs uppercase tracking-wide text-slate-500">{templateName}</p>
      <h2 className="mb-5 border-b border-slate-200 pb-3 text-2xl font-bold">{title}</h2>
      <dl className="space-y-5">
        {schema.fields.map((f) => {
          const v = values[f.id];
          if (f.type === "signature") return (<div key={f.id} className="break-inside-avoid"><dt className="text-xs font-semibold uppercase leading-5 text-slate-500">{f.label}</dt><dd className="mt-6 w-64 max-w-full border-b border-slate-700" /></div>);
          if (f.type === "line_items") {
            const items = Array.isArray(v) ? (v as LineItem[]) : [];
            return (
              <div key={f.id} className="break-inside-avoid"><dt className="text-xs font-semibold uppercase leading-5 text-slate-500">{f.label}</dt>
                <dd className="mt-1 overflow-x-auto"><table className="w-full table-fixed text-sm"><colgroup><col /><col className="w-14" /><col className="w-24" /><col className="w-24" /></colgroup><thead><tr className="border-b text-left text-slate-600"><th className="py-1 pr-2">Description</th><th className="px-2 text-right">Qty</th><th className="px-2 text-right">Unit price</th><th className="pl-2 text-right">Amount</th></tr></thead>
                  <tbody>{items.map((it, i) => (<tr key={i} className="border-b border-slate-100 align-top"><td className="break-words py-2 pr-2">{it.description || "—"}</td><td className="px-2 py-2 text-right">{normalizeInputNumber(it.quantity)}</td><td className="px-2 py-2 text-right whitespace-nowrap">{formatMoney(Number(it.unit_price), schema.currency)}</td><td className="py-2 pl-2 text-right whitespace-nowrap">{formatMoney(Number(it.quantity) * Number(it.unit_price), schema.currency)}</td></tr>))}</tbody>
                  <tfoot><tr><td colSpan={3} className="pt-3 text-right font-semibold">Total</td><td className="pt-3 text-right font-semibold whitespace-nowrap">{formatMoney(lineItemsTotal(items), schema.currency)}</td></tr></tfoot></table></dd></div>
            );
          }
          return (<div key={f.id}><dt className="text-xs font-semibold uppercase text-slate-500">{f.label}</dt><dd className="mt-0.5 whitespace-pre-wrap text-sm">{displayValue(f, v, schema.currency)}</dd></div>);
        })}
      </dl>
      <p className="mt-6 text-xs text-slate-400">On-screen preview. The final PDF is rendered by the PDF service and may differ slightly in layout.</p>
    </article>
  );
}
