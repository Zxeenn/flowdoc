# Production operations

## Health and alerting

- Configure an external uptime monitor for `GET https://YOUR_DOMAIN/api/health`.
- Treat HTTP 503 or two consecutive failed checks as degraded.
- Configure a second monitor for `GET PDF_SERVICE_URL/health`.
- Alert on HTTP 5xx rates, PDF generation failures, storage upload failures, Stripe webhook failures, and Supabase auth failures.
- Preserve application logs for at least 30 days.

## Redis-backed rate limits

Create an Upstash Redis database and set:

- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`

Set them on every web instance. Do not rely on the local in-memory fallback for production.

Test the configuration by sending 11 AI or PDF requests for one authenticated account and confirming the 11th request returns HTTP 429 with `Retry-After`.

## Supabase backups

Supabase Free does not include scheduled project backups. For a manual logical backup of the app's `public` schema:

1. Install Docker Desktop (required by the Supabase CLI database dump workflow) and start it.
2. From the repository root, authenticate the CLI and link the project. The CLI stores the database password in the OS credential store when available:

   ```powershell
   npx --yes supabase@latest login
   npx --yes supabase@latest link --project-ref tpqejbpezvhbivlpvmuj
   ```

3. Create timestamped schema and data exports outside the repository:

   ```powershell
   $backupDir = Join-Path $env:USERPROFILE "FlowdocBackups"
   New-Item -ItemType Directory -Force $backupDir | Out-Null
   $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
   npx --yes supabase@latest db dump --remote tpqejbpezvhbivlpvmuj --schema public --file (Join-Path $backupDir "flowdoc-$stamp-schema.sql")
   npx --yes supabase@latest db dump --remote tpqejbpezvhbivlpvmuj --schema public --data-only --file (Join-Path $backupDir "flowdoc-$stamp-data.sql")
   ```

4. Confirm both files exist and are non-empty. Encrypt them before copying to a private off-site location; they contain customer data.
5. Also preserve this repository's `supabase/migrations/` and environment configuration securely. Never put secrets in the backup folder or source control.
6. Perform a restore drill to a separate Supabase project at least quarterly, then verify tables, RLS policies, auth users, and the private `pdfs` bucket.
7. Record backup completion time, restore start/completion time, and the data-loss window.

**Important limitations:** these `public` schema dumps do not back up Supabase Auth users or Storage files. FlowDoc-generated PDFs are Storage objects, separate from database rows. This procedure is therefore not a complete point-in-time recovery plan. Before serving customers, enable Supabase scheduled backups or establish and test separate Auth and Storage recovery procedures as well.

Documented recovery targets should be agreed with each customer. Until recovery objectives are tested, do not promise a specific RPO or RTO.

## PDF storage lifecycle

- Keep the `pdfs` bucket private.
- Retain exports according to the published customer data-retention policy.
- Before deleting a user or organization, delete every object under the user's storage prefix.
- Add lifecycle retention only after confirming that no active document or export requires the object.
- Test storage deletion and document/export deletion under RLS.

## Dependency and image checks

The GitHub Actions workflow `.github/workflows/security.yml` runs:

- `npm audit --audit-level=high`
- web unit tests and type checking
- Python dependency consistency
- PDF service tests

Dependabot proposes weekly npm and Python updates. Security findings must be triaged: upgrade, patch, add a documented exception, or remove the affected dependency.

Before each production release:

1. Review open Dependabot alerts.
2. Run the security workflow.
3. Build the web Docker image and scan it with a container vulnerability scanner.
4. Build the PDF Docker image and scan it.
5. Rotate secrets if a release log or CI artifact may have exposed them.
