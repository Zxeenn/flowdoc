import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, readJson, requireUser } from "@/lib/api";

const body = z.object({
  display_name: z.string().trim().max(120).optional(),
  company_name: z.string().trim().max(120).optional(),
  accent_color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #1d4ed8").optional(),
  footer_text: z.string().trim().max(200).optional(),
});

export async function PATCH(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const raw = await readJson(req, 10_000);
  if (!raw.ok) return raw.response;
  const parsed = body.safeParse(raw.data);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid request.", 400);
  const { error } = await auth.supabase.from("profiles").update(parsed.data).eq("id", auth.user.id);
  if (error) return jsonError("Could not save settings.", 500);
  return NextResponse.json({ ok: true });
}
