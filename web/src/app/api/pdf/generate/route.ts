import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, readJson, requireUser } from "@/lib/api";
import { loadDocumentContext } from "@/lib/documents";
import { rateLimit } from "@/lib/ratelimit";
import { validateValues } from "@/lib/schema";

export const runtime = "nodejs";
export const maxDuration = 60;

const body = z.object({ document_id: z.string().uuid() });
const billingEnabled = () => Boolean(process.env.STRIPE_SECRET_KEY);

export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const rl = await rateLimit(`pdf:${auth.user.id}`, 10, 60_000);
  if (!rl.ok) {
    const response = jsonError("Too many PDF requests. Please wait a moment.", 429, { retryAfter: rl.retryAfter });
    response.headers.set("Retry-After", String(rl.retryAfter));
    return response;
  }

  const raw = await readJson(req, 10_000);
  if (!raw.ok) return raw.response;
  const parsed = body.safeParse(raw.data);
  if (!parsed.success) return jsonError("Invalid request.", 400);

  const serviceUrl = process.env.PDF_SERVICE_URL;
  const secret = process.env.PDF_SERVICE_SECRET;
  if (!serviceUrl || !secret) return jsonError("The PDF service is not configured.", 503);

  const ctx = await loadDocumentContext(auth.supabase, parsed.data.document_id);
  if (!ctx) return jsonError("Document not found.", 404);
  const result = validateValues(ctx.schema, ctx.doc.values_json, { strict: true });
  if (!result.ok) return jsonError("The document has missing or invalid fields.", 422, { fieldErrors: result.errors });

  if (billingEnabled()) {
    const { data: credits } = await auth.supabase.from("credits").select("balance").eq("user_id", auth.user.id).maybeSingle();
    if (!credits || credits.balance <= 0) return jsonError("You are out of PDF credits. Buy more in Settings.", 402);
  }

  const { data: profile } = await auth.supabase.from("profiles").select("company_name, accent_color, footer_text").eq("id", auth.user.id).maybeSingle();

  let pdf: Uint8Array;
  try {
    const res = await fetch(`${serviceUrl.replace(/\/$/, "")}/render`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-service-secret": secret },
      body: JSON.stringify({
        template: { name: ctx.template.name, description: ctx.template.description, currency: ctx.schema.currency, fields: ctx.schema.fields },
        values: result.values,
        branding: {
          company_name: profile?.company_name || null,
          accent_color: profile?.accent_color || "#1d4ed8",
          footer_text: profile?.footer_text || null,
        },
        document: { id: ctx.doc.id, title: ctx.doc.title, generated_at: new Date().toISOString() },
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) {
      console.error("PDF service responded", res.status);
      return jsonError("The PDF service failed to render this document.", 502);
    }
    pdf = new Uint8Array(await res.arrayBuffer());
  } catch (e) {
    console.error("PDF service unreachable", e instanceof Error ? e.message : e);
    return jsonError("The PDF service is unreachable. Try again shortly.", 502);
  }
  if (new TextDecoder().decode(pdf.slice(0, 4)) !== "%PDF") return jsonError("The PDF service returned an invalid file.", 502);

  if (billingEnabled()) {
    const { data: ok } = await auth.supabase.rpc("consume_credit");
    if (!ok) return jsonError("You are out of PDF credits. Buy more in Settings.", 402);
  }

  const exportId = crypto.randomUUID();
  const path = `${auth.user.id}/${ctx.doc.id}/${exportId}.pdf`;
  const up = await auth.supabase.storage.from("pdfs").upload(path, pdf, { contentType: "application/pdf", upsert: false });
  if (up.error) {
    console.error("Storage upload failed", up.error.message);
    return jsonError("Could not store the PDF.", 500);
  }
  const { error } = await auth.supabase.from("pdf_exports").insert({ id: exportId, user_id: auth.user.id, document_id: ctx.doc.id, storage_path: path, status: "complete" });
  if (error) {
    await auth.supabase.storage.from("pdfs").remove([path]);
    return jsonError("Could not record the PDF.", 500);
  }
  await auth.supabase.from("documents").update({ status: "generated" }).eq("id", ctx.doc.id);
  return NextResponse.json({ export_id: exportId }, { status: 201 });
}
