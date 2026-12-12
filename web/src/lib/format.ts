import type { Field } from "./schema";
import { lineItemsTotal } from "./schema";

export function formatMoney(n: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);
  } catch {
    return `${currency} ${n.toFixed(2)}`;
  }
}

export function normalizeInputNumber(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  const text = String(value).trim();
  if (!text) return "";
  const parsed = Number(text);
  return Number.isFinite(parsed) ? String(parsed) : text.replace(/^0+(?=\d)/, "");
}

export function displayValue(field: Field, value: unknown, currency: string): string {
  if (value === undefined || value === null || value === "") return "—";
  switch (field.type) {
    case "checkbox": return value === true ? "Yes" : "No";
    case "currency": return formatMoney(Number(value), currency);
    case "line_items": {
      const n = Array.isArray(value) ? value.length : 0;
      return `${n} line item${n === 1 ? "" : "s"} (total ${formatMoney(lineItemsTotal(value), currency)})`;
    }
    default: return String(value);
  }
}

export function slugify(label: string): string {
  const s = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  return /^[a-z]/.test(s) ? s : `f_${s}`.replace(/_$/, "") || "field";
}
