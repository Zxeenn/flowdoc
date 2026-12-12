import { describe, expect, it } from "vitest";
import { defaultValues, lineItemsTotal, templateSchema, validateValues } from "./schema";
import { normalizeInputNumber } from "./format";

const schema = templateSchema.parse({
  fields: [
    { id: "client", type: "text", label: "Client", required: true },
    { id: "amount", type: "currency", label: "Amount" },
    { id: "when", type: "date", label: "Date" },
    { id: "terms", type: "select", label: "Terms", options: ["Net 15", "Net 30"], default: "Net 30" },
    { id: "agree", type: "checkbox", label: "Agree", required: true },
    { id: "items", type: "line_items", label: "Items", required: true },
    { id: "sig", type: "signature", label: "Signature" },
  ],
});
const good = { client: " Acme ", agree: true, items: [{ description: "Work", quantity: 2, unit_price: 10 }] };

describe("templateSchema", () => {
  it("applies defaults", () => { expect(schema.currency).toBe("USD"); expect(schema.fields[0].required).toBe(true); });
  it("rejects duplicate ids", () => {
    const r = templateSchema.safeParse({ fields: [{ id: "a", type: "text", label: "A" }, { id: "a", type: "text", label: "B" }] });
    expect(r.success).toBe(false);
  });
  it("requires options for select", () => {
    expect(templateSchema.safeParse({ fields: [{ id: "s", type: "select", label: "S" }] }).success).toBe(false);
  });
  it("rejects bad ids and unknown types", () => {
    expect(templateSchema.safeParse({ fields: [{ id: "Bad Id", type: "text", label: "x" }] }).success).toBe(false);
    expect(templateSchema.safeParse({ fields: [{ id: "a", type: "file", label: "x" }] }).success).toBe(false);
  });
});

describe("validateValues", () => {
  it("accepts a complete document in strict mode and trims text", () => {
    const r = validateValues(schema, good, { strict: true });
    expect(r.ok).toBe(true);
    expect(r.values.client).toBe("Acme");
  });
  it("reports missing required fields in strict mode only", () => {
    const strict = validateValues(schema, {}, { strict: true });
    expect(Object.keys(strict.errors).sort()).toEqual(["agree", "client", "items"]);
    expect(validateValues(schema, {}, { strict: false }).ok).toBe(true);
  });
  it("drops unknown keys and signature values", () => {
    const r = validateValues(schema, { ...good, evil: "x", sig: "forged" }, { strict: true });
    expect(r.values).not.toHaveProperty("evil");
    expect(r.values).not.toHaveProperty("sig");
  });
  it("validates types", () => {
    const r = validateValues(schema, { ...good, amount: -5, when: "13/45/2020", terms: "Net 99" }, { strict: true });
    expect(r.errors.amount).toMatch(/negative/i);
    expect(r.errors.when).toBeDefined();
    expect(r.errors.terms).toBeDefined();
  });
  it("is stricter about line items when strict", () => {
    const rows = [{ description: "", quantity: 0, unit_price: 5 }];
    expect(validateValues(schema, { ...good, items: rows }, { strict: true }).errors.items).toBeDefined();
    expect(validateValues(schema, { ...good, items: rows }, { strict: false }).errors.items).toBeUndefined();
  });
  it("omits invalid AI-style suggestions rather than throwing", () => {
    const r = validateValues(schema, { client: 42, amount: "abc", terms: "Net 15" }, { strict: false });
    expect(r.values).toEqual({ terms: "Net 15" });
  });
});

describe("helpers", () => {
  it("computes totals", () => { expect(lineItemsTotal([{ quantity: 2, unit_price: 2.5 }, { quantity: 1, unit_price: 1 }])).toBe(6); expect(lineItemsTotal(null)).toBe(0); });
  it("builds default values", () => { expect(defaultValues(schema)).toEqual({ terms: "Net 30" }); });
  it("normalizes leading zeros in numeric inputs", () => {
    expect(normalizeInputNumber("0100")).toBe("100");
    expect(normalizeInputNumber("001.50")).toBe("1.5");
    expect(normalizeInputNumber("")).toBe("");
  });
});
