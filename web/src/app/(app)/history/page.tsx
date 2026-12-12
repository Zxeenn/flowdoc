import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function History() {
  const { data: exports } = await createClient().from("pdf_exports").select("id, created_at, status, documents(id, title)").order("created_at", { ascending: false }).limit(100);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">PDF history</h1>
      {!exports?.length ? <p className="card text-sm text-slate-600">No PDFs generated yet. Open a document and choose “Generate PDF”.</p> : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-600"><tr><th className="px-4 py-2" scope="col">Document</th><th className="px-4 py-2" scope="col">Generated</th><th className="px-4 py-2" scope="col">Status</th><th className="px-4 py-2" scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody className="divide-y divide-slate-200">
              {exports.map((e) => {
                const d = e.documents as unknown as { id: string; title: string } | null;
                return (
                  <tr key={e.id}>
                    <td className="px-4 py-2">{d ? <Link className="text-brand-700 hover:underline" href={`/documents/${d.id}`}>{d.title}</Link> : "—"}</td>
                    <td className="px-4 py-2">{new Date(e.created_at).toLocaleString()}</td>
                    <td className="px-4 py-2">{e.status}</td>
                    <td className="space-x-3 px-4 py-2 text-right"><Link className="text-brand-700 hover:underline" href={`/exports/${e.id}`}>View</Link><a className="text-brand-700 hover:underline" href={`/api/pdf/${e.id}/download?dl=1`}>Download</a></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
