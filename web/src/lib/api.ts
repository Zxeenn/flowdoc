import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const jsonError = (error: string, status: number, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ error, ...extra }, { status });

export async function requireUser() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, response: jsonError("You need to sign in.", 401) };
  return { ok: true as const, supabase, user };
}

export async function readJson(req: Request, maxChars = 200_000) {
  const contentLength = req.headers.get("content-length");
  if (contentLength && /^\d+$/.test(contentLength) && Number(contentLength) > maxChars) {
    return { ok: false as const, response: jsonError("Request too large.", 413) };
  }
  const text = await req.text();
  if (new TextEncoder().encode(text).byteLength > maxChars) {
    return { ok: false as const, response: jsonError("Request too large.", 413) };
  }
  try {
    return { ok: true as const, data: JSON.parse(text) as unknown };
  } catch {
    return { ok: false as const, response: jsonError("Invalid JSON body.", 400) };
  }
}

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
