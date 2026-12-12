import type { SupabaseClient } from "@supabase/supabase-js";
import { isUuid } from "./api";
import { templateSchema, type TemplateSchema } from "./schema";

/** Loads a document + its template through the caller's RLS-scoped client. */
export async function loadDocumentContext(supabase: SupabaseClient, id: string) {
  if (!isUuid(id)) return null;
  const { data: doc } = await supabase.from("documents").select("*").eq("id", id).maybeSingle();
  if (!doc) return null;
  const { data: template } = await supabase.from("templates").select("*").eq("id", doc.template_id).maybeSingle();
  if (!template) return null;
  const parsed = templateSchema.safeParse(template.schema_json);
  if (!parsed.success) return null;
  return { doc, template, schema: parsed.data as TemplateSchema };
}
