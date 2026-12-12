import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { TemplateEditor } from "@/components/TemplateEditor";
import { isUuid } from "@/lib/api";
import { templateSchema } from "@/lib/schema";

export default async function EditTemplate({ params }: { params: { id: string } }) {
  if (!isUuid(params.id)) notFound();
  const { data } = await createClient().from("templates").select("*").eq("id", params.id).maybeSingle();
  if (!data) notFound();
  if (data.is_system) redirect(`/templates/new?from=${data.id}`);
  const parsed = templateSchema.safeParse(data.schema_json);
  if (!parsed.success) notFound();
  return (<div><h1 className="mb-4 text-2xl font-bold">Edit template</h1><TemplateEditor id={data.id} initial={{ name: data.name, description: data.description ?? "", schema: parsed.data }} /></div>);
}
