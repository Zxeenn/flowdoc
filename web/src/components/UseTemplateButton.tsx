"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function UseTemplateButton({ templateId, label = "Use template" }: { templateId: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true); setError(null);
    const res = await fetch("/api/documents", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ template_id: templateId }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setError(data.error ?? "Could not create the document."); setBusy(false); return; }
    router.push(`/documents/${data.id}`);
  }
  return (
    <div>
      <button className="btn btn-primary" onClick={go} disabled={busy}>{busy ? "Creating…" : label}</button>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}
