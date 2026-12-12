# Manual end-to-end test (happy path + RLS)

Setup: Supabase migrations applied, PDF service running, `web` running locally, `LLM_API_KEY` set for step 5 (skip otherwise).

## A. Happy path
1. Open `/`, click **Get started**, enter an email, open the magic link (same browser). ✅ Lands on `/dashboard`.
2. **Templates → Create template.** Name "Invoice", add: Text "Client" (required), Date "Due", Currency "Deposit", Line items "Items" (required), Signature "Approved by". Save. ✅ Appears under Custom.
   - Negative: add two fields with the same id → save → ✅ clear "Duplicate field id" error.
3. **New document** → use "Invoice". ✅ Editor opens as *draft*.
4. Click **Mark ready** with nothing filled. ✅ Red messages on Client and Items; status stays draft.
5. (AI configured) Paste: `Invoice Acme Corp, 3 hours design at 90/hr and 1 logo at 250.` → **Suggest values**. ✅ Items show an "AI suggested" box; the form is **unchanged** until you click Accept. Dismiss one, accept one. Disclaimer is visible.
   (AI not configured) ✅ Panel states AI is disabled; rest of form works.
6. Fill/fix fields, open the **Preview** tab. ✅ Table and total match.
7. **Generate PDF**. ✅ Redirected to `/exports/<id>` with an embedded PDF; header/footer/page numbers present; **Download PDF** saves `<title>.pdf`.
8. **PDF history** lists it; Download works; the document status is *generated*.
9. Add 60+ line items and regenerate. ✅ Table spans pages, header row repeats, "Page n of N" correct.

## B. RLS isolation (two users)
1. Sign in as user A in browser 1; create a document + PDF. Note the document URL and the export URL.
2. Sign in as user B in a private window; open A's document URL and A's `/exports/<id>` and `/api/pdf/<id>/download`. ✅ All 404.
3. As B, in the browser console: `await fetch('/api/documents/<A-doc-id>',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({values:{}})})` ✅ 404; `DELETE` ✅ 404.
4. Optional SQL check (SQL editor, impersonating B): `select count(*) from documents where user_id = '<A-id>'` returns 0 under RLS; system templates remain visible to B while A's custom templates do not.

## C. PDF service protection
- `curl -i localhost:8000/health` → 200.
- `curl -i -X POST localhost:8000/render -H 'content-type: application/json' -d '{}'` → 401.
- Stop the service and click Generate PDF → friendly "PDF service is unreachable" message.

## D. Stripe (optional, TEST MODE, unvalidated)
With keys + `stripe listen` running: buy credits with 4242… → balance +10 after webhook. Replaying the same event does not add credits twice. With keys unset, Settings shows billing disabled and PDFs are unlimited.
