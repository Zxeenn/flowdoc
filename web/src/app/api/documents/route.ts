import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, readJson, requireUser } from "@/lib/api";
import { defaultValues, templateSchema } from "@/lib/schema";

const body = z.object({ template_id: z.string().uuid(), title: z.string().trim().min(1).max(160).optional() });

export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const raw = await readJson(req);
  if (!raw.ok) return raw.response;
  const parsed = body.safeParse(raw.data);
  if (!parsed.success) return jsonError("Invalid request.", 400);

  const { data: template } = await auth.supabase.from("templates").select("*").eq("id", parsed.data.template_id).maybeSingle();
  if (!template) return jsonError("Template not found.", 404);
  const schema = templateSchema.safeParse(template.schema_json);
  if (!schema.success) return jsonError("Template schema is invalid.", 422);

  const { data, error } = await auth.supabase
    .from("documents")
    .insert({
      user_id: auth.user.id,
      template_id: template.id,
      title: parsed.data.title ?? `${template.name} — ${new Date().toISOString().slice(0, 10)}`,
      values_json: defaultValues(schema.data),
      status: "draft",
    })
    .select("id")
    .single();
  if (error || !data) return jsonError("Could not create the document.", 500);
  return NextResponse.json({ id: data.id }, { status: 201 });
}
