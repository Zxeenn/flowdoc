import { NextResponse } from "next/server";
import { isUuid, jsonError, readJson, requireUser } from "@/lib/api";
import { issuesOf, templateBody } from "@/lib/templates";

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  if (!isUuid(params.id)) return jsonError("Template not found.", 404);
  const raw = await readJson(req);
  if (!raw.ok) return raw.response;
  const parsed = templateBody.safeParse(raw.data);
  if (!parsed.success) return jsonError("Invalid template.", 422, { issues: issuesOf(parsed.error) });

  // RLS only matches the caller's own non-system templates.
  const { data, error } = await auth.supabase
    .from("templates")
    .update({ name: parsed.data.name, description: parsed.data.description ?? null, schema_json: parsed.data.schema_json })
    .eq("id", params.id)
    .select("id")
    .maybeSingle();
  if (error) return jsonError("Could not save the template.", 500);
  if (!data) return jsonError("Template not found or read-only.", 404);
  return NextResponse.json({ id: data.id });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  if (!isUuid(params.id)) return jsonError("Template not found.", 404);
  const { error, count } = await auth.supabase.from("templates").delete({ count: "exact" }).eq("id", params.id);
  if (error?.code === "23503") return jsonError("This template is used by existing documents. Delete those documents first.", 409);
  if (error) return jsonError("Could not delete the template.", 500);
  if (!count) return jsonError("Template not found or read-only.", 404);
  return NextResponse.json({ ok: true });
}
