"use client";
import { useState } from "react";

export function BuyCreditsButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function buy() {
    setBusy(true); setError(null);
    const res = await fetch("/api/stripe/checkout", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) { setError(data.error ?? "Could not start checkout."); setBusy(false); return; }
    window.location.href = data.url;
  }
  return (<div><button className="btn btn-primary" onClick={buy} disabled={busy}>{busy ? "Redirecting…" : "Buy 10 credits ($5, test mode)"}</button>{error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}</div>);
}
