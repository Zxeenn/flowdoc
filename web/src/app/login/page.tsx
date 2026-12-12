"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(params.get("error") ? "That sign-in link is invalid or expired. Request a new one." : null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError(null);
    const next = params.get("next") ?? "/dashboard";
    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) { setError(error.message); setState("idle"); } else setState("sent");
  }

  return (
    <main className="mx-auto mt-24 max-w-sm px-4">
      <div className="card">
        <h1 className="text-xl font-bold">Sign in to FlowDoc</h1>
        <p className="mt-1 text-sm text-slate-600">We&apos;ll email you a magic link. New here? The same link creates your account.</p>
        {state === "sent" ? (
          <p role="status" className="mt-4 rounded-md bg-green-50 p-3 text-sm text-green-800">Check your inbox for the sign-in link. Open it in this same browser.</p>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-3">
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" type="email" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <button className="btn btn-primary w-full" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Email me a link"}</button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
