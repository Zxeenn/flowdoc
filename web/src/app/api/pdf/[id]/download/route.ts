import { NextResponse } from "next/server";
import { isUuid, jsonError, requireUser } from "@/lib/api";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  if (!isUuid(params.id)) return jsonError("PDF not found.", 404);

  // RLS guarantees the row (and the storage object) belong to the caller.
  const { data: row } = await auth.supabase.from("pdf_exports").select("storage_path, documents(title)").eq("id", params.id).maybeSingle();
  if (!row) return jsonError("PDF not found.", 404);

  const title = (row.documents as unknown as { title: string } | null)?.title ?? "document";
  const filename = `${title.replace(/[^\w\- ]+/g, "").trim().slice(0, 80) || "document"}.pdf`;
  const download = new URL(req.url).searchParams.get("dl") === "1";
  const { data, error } = await auth.supabase.storage.from("pdfs").createSignedUrl(row.storage_path, 60, download ? { download: filename } : undefined);
  if (error || !data) return jsonError("Could not create a download link.", 500);
  return NextResponse.redirect(data.signedUrl, 302);
}
