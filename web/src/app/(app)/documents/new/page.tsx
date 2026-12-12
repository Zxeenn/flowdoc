import { createClient } from "@/lib/supabase/server";
import { UseTemplateButton } from "@/components/UseTemplateButton";

export default async function NewDocument() {
  const { data: templates } = await createClient().from("templates").select("id, name, description, is_system").order("is_system", { ascending: false }).order("name");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Choose a template</h1>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {templates?.map((t) => (
          <li key={t.id} className="card flex flex-col gap-3">
            <div><p className="font-semibold">{t.name}</p><p className="mt-1 text-sm text-slate-600">{t.description || "No description."}</p></div>
            <div className="mt-auto"><UseTemplateButton templateId={t.id} label="Start document" /></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
