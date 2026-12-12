"use client";

type Props = { enabled: boolean; notes: string; onNotes: (s: string) => void; busy: boolean; pending: number; onSuggest: () => void; onAcceptEmpty: () => void; onDismissAll: () => void };

export function AiPanel({ enabled, notes, onNotes, busy, pending, onSuggest, onAcceptEmpty, onDismissAll }: Props) {
  return (
    <aside aria-labelledby="ai-h" className="card space-y-3">
      <h2 id="ai-h" className="font-semibold">AI pre-fill assistant</h2>
      {!enabled ? (
        <p role="status" className="rounded-md bg-slate-100 p-3 text-sm text-slate-700">The AI assistant is disabled because no <code>LLM_API_KEY</code> is configured on the server. You can still fill the form manually.</p>
      ) : (
        <>
          <label htmlFor="ai-notes" className="label">Paste notes or context</label>
          <textarea id="ai-notes" rows={7} className="input" placeholder="e.g. Email thread, meeting notes, a client brief…" value={notes} onChange={(e) => onNotes(e.target.value)} maxLength={20000} />
          <button className="btn btn-primary w-full" onClick={onSuggest} disabled={busy || notes.trim().length < 10}>{busy ? "Thinking…" : "Suggest values"}</button>
          {pending > 0 && (
            <div className="space-y-2 text-sm"><p>{pending} suggestion{pending === 1 ? "" : "s"} waiting for your review.</p>
              <div className="flex gap-2"><button className="btn btn-secondary" onClick={onAcceptEmpty}>Accept into empty fields</button><button className="btn btn-secondary" onClick={onDismissAll}>Dismiss all</button></div></div>
          )}
        </>
      )}
      <p className="text-xs text-slate-500">AI-generated content can be wrong or incomplete. Suggestions are never applied automatically: review and edit everything before generating a PDF.</p>
    </aside>
  );
}
