import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, readJson, requireUser } from "@/lib/api";
import { loadDocumentContext } from "@/lib/documents";
import { aiEnabled, suggestValues } from "@/lib/llm";
import { rateLimit } from "@/lib/ratelimit";
import { validateValues } from "@/lib/schema";

export const runtime = "nodejs";
export const maxDuration = 60;

const body = z.object({ document_id: z.string().uuid(), notes: z.string().trim().min(10, "Paste a bit more context (at least 10 characters).").max(20_000) });

export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  if (!aiEnabled()) return jsonError("The AI assistant is not configured. Set LLM_API_KEY on the server to enable it.", 503, { code: "AI_DISABLED" });

  const rl = await rateLimit(`ai:${auth.user.id}`, 10, 60_000);
  if (!rl.ok) {
    const response = jsonError("Too many AI requests. Please wait a moment.", 429, { retryAfter: rl.retryAfter });
    response.headers.set("Retry-After", String(rl.retryAfter));
    return response;
  }

  const raw = await readJson(req, 40_000);
  if (!raw.ok) return raw.response;
  const parsed = body.safeParse(raw.data);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid request.", 400);

  const ctx = await loadDocumentContext(auth.supabase, parsed.data.document_id);
  if (!ctx) return jsonError("Document not found.", 404);

  try {
    const rawSuggestions = await suggestValues(ctx.schema, parsed.data.notes);
    // Only schema-valid values for known fields survive; everything is returned as *suggestions*, never saved.
    const { values } = validateValues(ctx.schema, rawSuggestions, { strict: false });
    return NextResponse.json({ suggestions: values });
  } catch (e) {
    console.error("AI prefill failed", e instanceof Error ? e.message : e);
    return jsonError("The AI assistant could not process that request. Try again.", 502);
  }
}
