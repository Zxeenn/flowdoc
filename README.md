# FlowDoc

Micro-SaaS that turns structured forms (quotes, purchase orders, grant applications, or your own templates) into clean PDFs, with an optional AI pre-fill assistant.

| Part | Tech | Deploy to |
|---|---|---|
| `web/` | Next.js 14 (App Router) + TypeScript + Tailwind, Zod | Vercel |
| `supabase/` | Postgres + RLS + Auth + private Storage bucket (SQL migrations) | Supabase |
| `pdf-service/` | FastAPI + Pydantic + WeasyPrint, Dockerfile | Render / Fly / Railway / any Docker host |

PDFs are rendered **only** by the Python service. Next.js never generates PDFs. No part depends on a builder-specific host.

## Architecture
Browser → Next.js API routes (auth via Supabase cookies, Zod validation, rate limits) → Supabase (RLS enforces ownership) and → PDF service (`POST /render`, `X-Service-Secret` header). Generated PDFs are stored in the private `pdfs` bucket under `<user_id>/...`; downloads are 60-second signed URLs minted after an RLS-checked lookup. The service-role key is used in exactly one place (Stripe webhook).

## Local setup
Prereqs: Node 20+, Python 3.11+ (or Docker), a Supabase project (free tier is fine).

1. **Database.** In Supabase → SQL editor, run `supabase/migrations/0001_init.sql`, then `0002_seed_system_templates.sql`. (Or with the CLI: `supabase link --project-ref <ref> && supabase db push`.)
2. **Auth.** Supabase → Authentication → URL Configuration: Site URL `http://localhost:3000`; add redirect URL `http://localhost:3000/auth/callback`. Email magic links work out of the box (Supabase's built-in mailer is rate-limited; configure SMTP for real use). Magic links use PKCE, so open the link in the same browser you requested it from.
3. **PDF service.**
   ```bash
   cd pdf-service
   cp .env.example .env            # set PDF_SERVICE_SECRET
   # Docker (recommended; includes WeasyPrint system libs):
   docker build -t flowdoc-pdf . && docker run --rm -p 8000:8000 --env-file .env flowdoc-pdf
   # or native (needs pango; see WeasyPrint docs):
   python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
   export $(grep -v '^#' .env | xargs) && uvicorn app.main:app --port 8000
   ```
   Check: `curl localhost:8000/health` → `{"status":"ok"}`.
4. **Web app.**
   ```bash
   cd web && cp .env.example .env.local   # fill Supabase URL/anon key, PDF_SERVICE_URL, PDF_SERVICE_SECRET
   npm install && npm run dev             # http://localhost:3000
   ```
   `PDF_SERVICE_SECRET` must be identical in both places.

## AI assistant (optional)
Set `LLM_API_KEY` (server env only). `LLM_PROVIDER=anthropic` (default) or `openai`; `LLM_MODEL` optionally overrides the model. Without a key the panel shows a clear "disabled" message and the rest of the app works. The model is told to omit anything it can't support from the notes, returned values are re-validated against the template schema server-side, and they appear in the UI as **AI suggested** items that are only applied when the user clicks Accept (or "Accept into empty fields", which never overwrites existing input).

## Stripe (optional, TEST MODE, unvalidated)
Billing is a $5 / 10-credit pack; every account starts with 5 free credits; each PDF costs one credit **only when `STRIPE_SECRET_KEY` is set**. Live keys (`sk_live_`) are refused by design. This flow has **not** been validated end-to-end against a Stripe account and must not be treated as production billing.
1. Dashboard (test mode) → copy the secret + publishable keys into `.env.local`.
2. `stripe listen --forward-to localhost:3000/api/stripe/webhook`; copy the printed `whsec_...` to `STRIPE_WEBHOOK_SECRET`; also set `SUPABASE_SERVICE_ROLE_KEY`.
3. Settings → "Buy 10 credits" → pay with `4242 4242 4242 4242`. The webhook calls `apply_credit_purchase` (idempotent per Stripe event id).

## Deployment
- **Supabase:** run both migrations on the production project; set Site URL + redirect URL to your domain; configure SMTP.
- **PDF service:** deploy `pdf-service/` as a Docker service (Render: "New Web Service → Docker", root dir `pdf-service`; Fly: `fly launch`; Railway: Dockerfile build). Set `PDF_SERVICE_SECRET`; the platform's `PORT` is honored. Health check path: `/health`.
- **Vercel:** import the repo, set Root Directory to `web`, add all variables from `web/.env.example` (`PDF_SERVICE_URL` = your service's https URL; `NEXT_PUBLIC_APP_URL` = your domain). The PDF route sets `maxDuration = 60`; check your plan's function limit.

## Tests
```bash
cd web && npm test && npm run typecheck          # schema/validation, rate limit, JSON extraction
cd pdf-service && pip install -r requirements-dev.txt && pytest   # health, auth, rendering, pagination, validation
```
End-to-end happy path (needs live Supabase + PDF service): follow `docs/MANUAL_TEST.md`, which also contains the RLS isolation check.

## Rate limiting
`/api/ai/prefill` and `/api/pdf/generate` allow 10 requests/minute/user. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to use shared, atomic Upstash Redis limits across instances. Without Redis, the app uses a local fallback for development. Both routes return `429` and `Retry-After` when blocked. Put the PDF service behind host-level request limits as additional defense; it is secret-protected and limits request bodies to 1 MB.

## Health checks
Use `GET /api/health` for the web app and its PDF dependency. Configure the production platform to alert on non-200 responses. The endpoint reports whether Redis-backed rate limiting is configured without exposing credentials.

## Security notes
RLS on every table; system templates are read-only; users cannot set `is_system`; storage objects are scoped to `<user_id>/`; all API inputs are Zod-validated and values are re-validated against the template schema (unknown keys dropped); secrets are server-only; the PDF service compares the secret in constant time, escapes all content (Jinja autoescape + CSS string sanitizing) and blocks external resource fetching. Middleware redirects are UX only: every route re-checks the session.

## Known gaps
See `HANDOVER.md`.
