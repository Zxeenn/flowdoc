import { NextResponse } from "next/server";
import { jsonError, readJson, requireUser } from "@/lib/api";
import { issuesOf, templateBody } from "@/lib/templates";

export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const raw = await readJson(req);
  if (!raw.ok) return raw.response;
  const parsed = templateBody.safeParse(raw.data);
  if (!parsed.success) return jsonError("Invalid template.", 422, { issues: issuesOf(parsed.error) });

  const { data, error } = await auth.supabase
    .from("templates")
    .insert({ user_id: auth.user.id, name: parsed.data.name, description: parsed.data.description ?? null, schema_json: parsed.data.schema_json, is_system: false })
    .select("id")
    .single();
  if (error || !data) return jsonError("Could not save the template.", 500);
  return NextResponse.json({ id: data.id }, { status: 201 });
}
