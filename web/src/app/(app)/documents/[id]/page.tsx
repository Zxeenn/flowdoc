import { notFound } from "next/navigation";
import { loadDocumentContext } from "@/lib/documents";
import { createClient } from "@/lib/supabase/server";
import { aiEnabled } from "@/lib/llm";
import { DocumentEditor } from "@/components/DocumentEditor";

export default async function DocumentPage({ params }: { params: { id: string } }) {
  const ctx = await loadDocumentContext(createClient(), params.id);
  if (!ctx) notFound();
  return (
    <DocumentEditor
      aiEnabled={aiEnabled()}
      doc={{ id: ctx.doc.id, title: ctx.doc.title, status: ctx.doc.status, values: ctx.doc.values_json ?? {} }}
      template={{ name: ctx.template.name, schema: ctx.schema }}
    />
  );
}
