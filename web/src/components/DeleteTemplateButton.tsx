"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function DeleteTemplateButton({ id }: { id: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  async function del() {
    if (!window.confirm("Delete this template?")) return;
    const res = await fetch(`/api/templates/${id}`, { method: "DELETE" });
    if (!res.ok) { setError((await res.json().catch(() => ({}))).error ?? "Could not delete."); return; }
    router.refresh();
  }
  return (<span><button className="btn btn-danger" onClick={del}>Delete</button>{error && <span role="alert" className="ml-2 text-xs text-red-700">{error}</span>}</span>);
}
