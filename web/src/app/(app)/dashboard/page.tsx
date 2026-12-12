import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

const badge: Record<string, string> = { draft: "bg-slate-100 text-slate-700", ready: "bg-amber-100 text-amber-800", generated: "bg-green-100 text-green-800" };

export default async function Dashboard() {
  const supabase = createClient();
  const [{ data: docs }, { data: templates }] = await Promise.all([
    supabase.from("documents").select("id, title, status, updated_at, templates(name)").order("updated_at", { ascending: false }).limit(8),
    supabase.from("templates").select("id, name, is_system").order("is_system", { ascending: false }).order("name").limit(6),
  ]);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <Link href="/documents/new" className="btn btn-primary">New document</Link>
      </div>
      <section aria-labelledby="recent">
        <h2 id="recent" className="mb-3 text-lg font-semibold">Recent documents</h2>
        {!docs?.length ? (
          <div className="card text-center text-sm text-slate-600">No documents yet. <Link className="text-brand-700 underline" href="/documents/new">Create your first one</Link>.</div>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
            {docs.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div>
                  <Link href={`/documents/${d.id}`} className="font-medium text-brand-700 hover:underline">{d.title}</Link>
                  <p className="text-xs text-slate-500">{(d.templates as unknown as { name: string } | null)?.name} · updated {new Date(d.updated_at).toLocaleString()}</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge[d.status]}`}>{d.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="tpl">
        <div className="mb-3 flex items-center justify-between"><h2 id="tpl" className="text-lg font-semibold">Templates</h2><Link href="/templates" className="text-sm text-brand-700 hover:underline">All templates</Link></div>
        <div className="grid gap-3 sm:grid-cols-3">
          {templates?.map((t) => (
            <div key={t.id} className="card"><p className="font-medium">{t.name}</p><p className="text-xs text-slate-500">{t.is_system ? "Built-in" : "Custom"}</p></div>
          ))}
        </div>
      </section>
    </div>
  );
}
