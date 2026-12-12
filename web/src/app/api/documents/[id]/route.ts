import { NextResponse } from "next/server";
import { z } from "zod";
import { isUuid, jsonError, readJson, requireUser } from "@/lib/api";
import { loadDocumentContext } from "@/lib/documents";
import { validateValues } from "@/lib/schema";

const body = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  values: z.record(z.unknown()),
  status: z.enum(["draft", "ready"]).default("draft"),
});

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const raw = await readJson(req);
  if (!raw.ok) return raw.response;
  const parsed = body.safeParse(raw.data);
  if (!parsed.success) return jsonError("Invalid request.", 400);

  const ctx = await loadDocumentContext(auth.supabase, params.id);
  if (!ctx) return jsonError("Document not found.", 404);

  const result = validateValues(ctx.schema, parsed.data.values, { strict: parsed.data.status === "ready" });
  if (!result.ok) return jsonError("Please fix the highlighted fields.", 422, { fieldErrors: result.errors });

  const { data, error } = await auth.supabase
    .from("documents")
    .update({ values_json: result.values, status: parsed.data.status, ...(parsed.data.title ? { title: parsed.data.title } : {}) })
    .eq("id", params.id)
    .select("id, title, status, values_json")
    .single();
  if (error || !data) return jsonError("Could not save the document.", 500);
  return NextResponse.json({ document: data });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  if (!isUuid(params.id)) return jsonError("Document not found.", 404);

  const { data: exports } = await auth.supabase.from("pdf_exports").select("storage_path").eq("document_id", params.id);
  if (exports?.length) await auth.supabase.storage.from("pdfs").remove(exports.map((e) => e.storage_path));
  const { error } = await auth.supabase.from("documents").delete().eq("id", params.id);
  if (error) return jsonError("Could not delete the document.", 500);
  return NextResponse.json({ ok: true });
}
