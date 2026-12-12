# FlowDoc handover checklist

Tick each item when transferred. A buyer should be able to deploy and run the product from this repo alone.

## 1. Source code
- [ ] Repo transferred (GitHub org/owner change) including full history; no secrets in history (`git log -p | grep -iE "sk_|service_role|secret"`).
- [ ] Layout: `web/` (Next.js), `pdf-service/` (FastAPI), `supabase/migrations/` (SQL), `docs/`.
- [ ] Tests green: `cd web && npm test`, `cd pdf-service && pytest`.

## 2. Domain & DNS
- [ ] Domain registrar account transferred (or domain push initiated); note registrar, expiry, auth code.
- [ ] DNS: app domain → Vercel; PDF service uses the host's URL (optionally a subdomain).
- [ ] Update Supabase Auth Site URL / redirect URLs and `NEXT_PUBLIC_APP_URL` to the new domain.

## 3. Accounts the buyer must own (create new or transfer)
- [ ] Vercel project · Supabase project · PDF-service host (Render/Fly/Railway) · LLM provider (Anthropic/OpenAI) · Stripe (see §7) · email/SMTP provider for auth mail.

## 4. Environment variables (rotate ALL on transfer)
| Where | Variable | Notes |
|---|---|---|
| Vercel | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public by design |
| Vercel | `SUPABASE_SERVICE_ROLE_KEY` | server only; used only by the Stripe webhook; rotate |
| Vercel | `NEXT_PUBLIC_APP_URL` | production URL |
| Vercel + PDF host | `PDF_SERVICE_URL` (Vercel), `PDF_SERVICE_SECRET` (both, identical) | generate a long random value (`openssl rand -hex 32`) |
| Vercel | `LLM_API_KEY`, `LLM_PROVIDER`, `LLM_MODEL` | optional; AI disabled if key empty |
| Vercel | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | optional; test keys only in this MVP |
| PDF host | `PORT` | usually injected |

## 5. Database ownership
- [ ] Supabase project ownership moved to buyer's organization (Project settings → transfer), or data exported (`pg_dump`) and migrations re-run on a new project.
- [ ] Migrations `0001`, `0002` applied; verify RLS enabled on all tables (`select tablename, rowsecurity from pg_tables where schemaname='public'`).
- [ ] Private `pdfs` bucket exists with policies; existing PDFs copied if migrating projects (paths are `<user_id>/<document_id>/<export_id>.pdf`, so user ids must be preserved).
- [ ] Backups enabled (Supabase paid plan PITR or scheduled dumps).

## 6. Brand assets
- [ ] Name "FlowDoc" is a **working name**: confirm trademark/availability, then rename in `web/src/app/layout.tsx`, landing page, nav, `<title>`, README.
- [ ] No logo/font/image assets are bundled; per-user PDF branding (company name, accent color, footer) lives in the `profiles` table. Add the buyer's logo and favicon (`web/src/app/icon.png`) if desired.

## 7. Stripe (optional)
- [ ] The billing flow is **test-mode only and unvalidated** for production. Live `sk_live_` keys are rejected in code on purpose.
- [ ] Before taking real money: new Stripe account, products/prices, tax/receipts, refund policy, webhook endpoint in Dashboard, remove the test-key guard in `api/stripe/checkout/route.ts`, test all failure paths, and review `apply_credit_purchase` idempotency with real events.
- [ ] The product can be launched with Stripe off (unlimited PDFs) if billing is deferred.

## 8. Deployment docs
- [ ] `README.md` covers local setup, Vercel + Supabase + PDF service deployment, Stripe test setup, AI key setup, tests. `docs/MANUAL_TEST.md` is the acceptance script, including the RLS check.

## 9. Known gaps / recommended next work
- Rate limiting is in-memory (best-effort on serverless); move to Redis/KV.
- No generated Supabase types (`supabase gen types`) and no Playwright E2E; the E2E is a manual script.
- Magic-link auth only; add OAuth providers in Supabase if wanted.
- Document edits are last-write-wins; no versioning, teams, roles or sharing (explicit non-goals).
- Storage cleanup: deleting a document removes its PDFs, but deleting a user account does not purge storage objects automatically.
- AI uses direct REST calls without retries/streaming; token/cost caps are only the 20k-character note limit and per-user rate limit.
- PDF layout is a single generic style; per-template layouts, logo upload and fonts for non-Latin scripts (add fonts to the Dockerfile) are not implemented.
- Billing is credits-only (no subscriptions, invoices or customer portal).
- Not load- or security-tested; run a dependency audit (`npm audit`, `pip-audit`) and a pen-test before public launch.

## 10. Transfer steps (suggested order)
1. Buyer creates Supabase, Vercel, PDF host (and optional Stripe/LLM) accounts.
2. Transfer repo; buyer runs tests locally.
3. Buyer applies migrations to their Supabase project (or accepts project transfer).
4. Buyer deploys PDF service, sets `PDF_SERVICE_SECRET`, verifies `/health`.
5. Buyer deploys web to Vercel with all variables; sets Auth URLs.
6. Run `docs/MANUAL_TEST.md` sections A–C on production.
7. Point the domain; rotate every secret the seller ever held; seller removes access.
8. Optional: migrate existing user data and PDFs; announce.
