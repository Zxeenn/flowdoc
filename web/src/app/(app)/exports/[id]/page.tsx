import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/api";

export default async function ExportPage({ params }: { params: { id: string } }) {
  if (!isUuid(params.id)) notFound();
  const { data } = await createClient().from("pdf_exports").select("id, created_at, documents(id, title)").eq("id", params.id).maybeSingle();
  if (!data) notFound();
  const d = data.documents as unknown as { id: string; title: string } | null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">{d?.title ?? "PDF"}</h1><p className="text-sm text-slate-500">Generated {new Date(data.created_at).toLocaleString()}</p></div>
        <div className="flex gap-2">
          {d && <Link href={`/documents/${d.id}`} className="btn btn-secondary">Back to document</Link>}
          <a href={`/api/pdf/${data.id}/download?dl=1`} className="btn btn-primary">Download PDF</a>
        </div>
      </div>
      <iframe title="PDF preview" src={`/api/pdf/${data.id}/download`} className="h-[75vh] w-full rounded-lg border border-slate-200 bg-white" />
      <p className="text-xs text-slate-500">Preview not showing? <a className="underline" href={`/api/pdf/${data.id}/download`} target="_blank" rel="noreferrer">Open in a new tab</a>.</p>
    </div>
  );
}
