# FlowDoc: quick start (about 15 minutes)

You need: a free [Supabase](https://supabase.com) account and [Docker Desktop](https://www.docker.com/products/docker-desktop/). No coding required.

**1. Create the database**
- In Supabase, create a new project.
- Open **SQL Editor → New query**, paste the entire contents of `supabase/ALL_IN_ONE.sql`, click **Run**. (Run it once only.)
- Go to **Authentication → URL Configuration**: set *Site URL* to `http://localhost:3000` and add `http://localhost:3000/auth/callback` under *Redirect URLs*.

**2. Add your settings**
- Copy `.env.example` to a new file named `.env`.
- From Supabase **Project Settings → API**, paste the Project URL, `anon` key and `service_role` key into `.env`.
- Set `PDF_SERVICE_SECRET` to any long random text (e.g. 40+ random characters).
- Optional: add `LLM_API_KEY` to turn on the AI assistant. Leave Stripe empty.

**3. Start it**
```
docker compose up --build
```
Open http://localhost:3000, enter your email, and click the magic link from the email **in the same browser**.

**4. Try it**: New document → pick Quote → fill it in → **Generate PDF**.

## Putting it online instead of your computer
See `README.md` (Vercel + Supabase + a Docker host such as Render). `HANDOVER.md` is the ownership-transfer checklist.

## Good to know
- Supabase's built-in email sender is limited to a few emails per hour; add SMTP in Supabase for real use.
- Never share your `.env` file or post it anywhere. It contains secrets.
- Stripe billing is test-mode only and not production-validated. AI suggestions must always be reviewed.
