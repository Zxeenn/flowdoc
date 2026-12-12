"use client";
import { useState } from "react";

type P = { display_name: string; company_name: string; accent_color: string; footer_text: string };

export function ProfileForm({ initial }: { initial: P }) {
  const [p, setP] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof P) => (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const res = await fetch("/api/profile", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(p) });
    const data = await res.json().catch(() => ({}));
    setMsg(res.ok ? { ok: true, text: "Saved." } : { ok: false, text: data.error ?? "Could not save." });
    setBusy(false);
  }
  return (
    <form onSubmit={save} className="space-y-3">
      <div><label className="label" htmlFor="dn">Display name</label><input id="dn" className="input" value={p.display_name} onChange={set("display_name")} maxLength={120} /></div>
      <div><label className="label" htmlFor="cn">Company name (shown on PDFs)</label><input id="cn" className="input" value={p.company_name} onChange={set("company_name")} maxLength={120} /></div>
      <div><label className="label" htmlFor="ac">Accent color</label><input id="ac" type="color" className="h-10 w-20 rounded border border-slate-300" value={p.accent_color} onChange={set("accent_color")} /></div>
      <div><label className="label" htmlFor="ft">PDF footer text</label><input id="ft" className="input" value={p.footer_text} onChange={set("footer_text")} maxLength={200} /></div>
      <div className="flex items-center gap-3"><button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>{msg && <span role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.text}</span>}</div>
    </form>
  );
}
