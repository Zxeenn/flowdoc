import { createClient } from "@/lib/supabase/server";
import { TemplateEditor } from "@/components/TemplateEditor";
import { isUuid } from "@/lib/api";
import { templateSchema } from "@/lib/schema";

export default async function NewTemplate({ searchParams }: { searchParams: { from?: string } }) {
  let initial;
  if (searchParams.from && isUuid(searchParams.from)) {
    const { data } = await createClient().from("templates").select("name, description, schema_json").eq("id", searchParams.from).maybeSingle();
    const parsed = data && templateSchema.safeParse(data.schema_json);
    if (data && parsed && parsed.success) initial = { name: `${data.name} (copy)`, description: data.description ?? "", schema: parsed.data };
  }
  return (<div><h1 className="mb-4 text-2xl font-bold">New template</h1><TemplateEditor initial={initial} /></div>);
}
