import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { UseTemplateButton } from "@/components/UseTemplateButton";
import { DeleteTemplateButton } from "@/components/DeleteTemplateButton";

export default async function Templates() {
  const { data: templates } = await createClient().from("templates").select("id, name, description, is_system").order("is_system", { ascending: false }).order("name");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Templates</h1>
        <Link href="/templates/new" className="btn btn-primary">Create template</Link>
      </div>
      {!templates?.length ? <p className="card text-sm text-slate-600">No templates found. Did you run the seed migration?</p> : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {templates.map((t) => (
            <li key={t.id} className="card flex flex-col gap-3">
              <div>
                <p className="font-semibold">{t.name} <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-normal text-slate-600">{t.is_system ? "Built-in" : "Custom"}</span></p>
                <p className="mt-1 text-sm text-slate-600">{t.description || "No description."}</p>
              </div>
              <div className="mt-auto flex flex-wrap items-center gap-2">
                <UseTemplateButton templateId={t.id} />
                {t.is_system ? <Link className="btn btn-secondary" href={`/templates/new?from=${t.id}`}>Customize a copy</Link> : (<><Link className="btn btn-secondary" href={`/templates/${t.id}`}>Edit</Link><DeleteTemplateButton id={t.id} /></>)}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
