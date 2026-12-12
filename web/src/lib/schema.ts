import { z } from "zod";

export const FIELD_TYPES = [
  "text", "textarea", "number", "date", "select", "checkbox", "currency", "line_items", "signature",
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: "Text", textarea: "Long text", number: "Number", date: "Date", select: "Dropdown",
  checkbox: "Checkbox", currency: "Currency", line_items: "Line items table", signature: "Signature placeholder",
};

export const fieldSchema = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/, "Field id must be lowercase letters, digits or underscores, starting with a letter"),
    type: z.enum(FIELD_TYPES),
    label: z.string().trim().min(1, "Label is required").max(120),
    required: z.boolean().default(false),
    placeholder: z.string().max(200).optional(),
    default: z.union([z.string().max(10000), z.number(), z.boolean()]).optional(),
    options: z.array(z.string().trim().min(1).max(100)).max(50).optional(),
  })
  .superRefine((f, ctx) => {
    if (f.type === "select" && (!f.options || f.options.length === 0)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["options"], message: "Dropdown fields need at least one option" });
    }
  });

export const templateSchema = z
  .object({
    version: z.literal(1).default(1),
    currency: z.string().regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code").default("USD"),
    fields: z.array(fieldSchema).min(1, "Add at least one field").max(60),
  })
  .superRefine((t, ctx) => {
    const seen = new Set<string>();
    t.fields.forEach((f, i) => {
      if (seen.has(f.id)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["fields", i, "id"], message: `Duplicate field id "${f.id}"` });
      }
      seen.add(f.id);
    });
  });

export type Field = z.infer<typeof fieldSchema>;
export type TemplateSchema = z.infer<typeof templateSchema>;
export type LineItem = { description: string; quantity: number; unit_price: number };
export type Values = Record<string, unknown>;

const isEmpty = (v: unknown) =>
  v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

const num = (label: string) => z.coerce.number({ invalid_type_error: `${label} must be a number` });
const lineItemLoose = z.object({
  description: z.string().max(300),
  quantity: num("Quantity").min(0).max(1e9),
  unit_price: num("Unit price").min(0).max(1e12),
});
const lineItemStrict = lineItemLoose.extend({
  description: z.string().trim().min(1, "Every line item needs a description").max(300),
  quantity: num("Quantity").positive("Quantity must be greater than 0").max(1e9),
});

function validatorFor(field: Field, strict: boolean): z.ZodTypeAny {
  switch (field.type) {
    case "text": return z.string().trim().max(500, "Too long (max 500 characters)");
    case "textarea": return z.string().trim().max(10000, "Too long (max 10,000 characters)");
    case "number": return num("Value").finite().min(-1e12).max(1e12);
    case "currency": return num("Amount").finite().min(0, "Amount cannot be negative").max(1e12);
    case "date":
      return z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date").refine((s) => !Number.isNaN(Date.parse(s)), "Use a valid date");
    case "select": {
      const options = field.options ?? [];
      return z.string().refine((v) => options.includes(v), "Choose one of the listed options");
    }
    case "line_items":
      return z.array(strict ? lineItemStrict : lineItemLoose).max(500, "Too many line items (max 500)");
    default:
      return z.never();
  }
}

export type ValidationResult = { ok: boolean; errors: Record<string, string>; values: Values };

/** Validates values against a template. Unknown keys are dropped; invalid fields are reported and omitted. */
export function validateValues(schema: TemplateSchema, values: unknown, opts: { strict: boolean }): ValidationResult {
  const input = values && typeof values === "object" && !Array.isArray(values) ? (values as Values) : {};
  const errors: Record<string, string> = {};
  const out: Values = {};
  for (const field of schema.fields) {
    if (field.type === "signature") continue;
    const raw = input[field.id];
    if (field.type === "checkbox") {
      if (raw !== undefined && raw !== null && typeof raw !== "boolean") errors[field.id] = "Invalid value";
      else if (typeof raw === "boolean") out[field.id] = raw;
      if (opts.strict && field.required && raw !== true) errors[field.id] = `${field.label} must be checked`;
      continue;
    }
    if (isEmpty(raw)) {
      if (opts.strict && field.required) errors[field.id] = `${field.label} is required`;
      continue;
    }
    const parsed = validatorFor(field, opts.strict).safeParse(raw);
    if (parsed.success) out[field.id] = parsed.data;
    else errors[field.id] = parsed.error.issues[0]?.message ?? "Invalid value";
  }
  return { ok: Object.keys(errors).length === 0, errors, values: out };
}

export function defaultValues(schema: TemplateSchema): Values {
  const out: Values = {};
  for (const f of schema.fields) {
    if (f.type !== "signature" && f.default !== undefined && f.type !== "line_items") out[f.id] = f.default;
  }
  return out;
}

export function lineItemsTotal(items: unknown): number {
  if (!Array.isArray(items)) return 0;
  return items.reduce((sum, it) => {
    const q = Number((it as LineItem)?.quantity);
    const p = Number((it as LineItem)?.unit_price);
    return sum + (Number.isFinite(q) && Number.isFinite(p) ? q * p : 0);
  }, 0);
}
