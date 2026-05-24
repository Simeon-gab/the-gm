# RUNBOOK.md — Operations

How to deploy, debug, and recover from common situations.

---

## Local development

### First-time setup

```bash
# Clone
git clone <repo-url>
cd the-gm

# Install
npm install

# Env vars
cp .env.example .env.local
# Edit .env.local with your keys

# Database
# Option 1: Use the existing Supabase project (recommended for solo dev)
#   Get the URL and keys from supabase.com → your project → settings
# Option 2: Local Supabase via Docker (more isolated)
#   npx supabase start

# Run migrations against your Supabase project
# (Open Supabase Studio → SQL Editor → paste each migration in order)

# Inngest dev server (in a second terminal)
npx inngest-cli@latest dev

# Next.js dev server (in a third terminal)
npm run dev
```

### Daily dev workflow

```bash
# Pull latest
git pull

# Install if dependencies changed
npm install

# Start everything
npx inngest-cli@latest dev &
npm run dev
```

### Running scripts

```bash
# Seed a test store
npx tsx src/scripts/seed.ts

# Backfill 90 days of Loyverse data for a store
npx tsx src/scripts/loyverse-backfill.ts <store_id>

# Manually trigger a morning briefing for testing
npx tsx src/scripts/test-briefing.ts <store_id>
```

---

## Deployment

### Vercel

The `main` branch auto-deploys to production. Every other branch gets a
preview deployment.

Required env vars in Vercel (Settings → Environment Variables):
- All of `.env.example` except `NEXT_PUBLIC_*` (those go in too, just
  also exposed to the browser)
- Set for: Production, Preview, Development (yes, even though we use
  local for development — Vercel uses these for preview)

### Inngest

Connect Inngest to the production deployment:

1. Inngest dashboard → Settings → Webhooks
2. Add URL: `https://<your-domain>/api/inngest`
3. Sync key gets written automatically on first sync
4. Verify in Inngest dashboard → Functions: should show all functions

### Supabase

Migrations are run manually via the Supabase SQL Editor. We do not use
the Supabase CLI for migrations in production because the local CLI
flow is fiddly and we're a small enough team to do it by hand.

When deploying a new migration:

1. Open `supabase/migrations/NNNN_*.sql`
2. Open Supabase Studio → SQL Editor
3. Paste, review, run
4. Verify with `select * from pg_tables where schemaname = 'public'`
   or run a sanity query
5. Commit the migration to git

---

## Common situations

### Supabase project paused

**Symptom:** Health check returns 500. Any DB query fails.

**Cause:** No activity for 7 days. (The keep-alive workflow should
prevent this, but it can happen if the workflow itself broke.)

**Fix:**
1. Supabase dashboard → unpause project (takes ~1 minute).
2. Check `.github/workflows/keep-alive.yml` — is it still running?
3. Check secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY` — still valid?

### Morning briefing didn't go out

**Symptom:** Owner didn't get briefing at expected time.

**Triage in order:**
1. Inngest dashboard → Functions → `morning-briefing` → look for failed
   runs. If failed, the error message is right there.
2. Check `briefings` table for the day. If no row, the function didn't
   start. Likely Inngest cron issue.
3. If row exists but `delivered_at IS NULL`, delivery failed. Check
   WhatsApp API logs.
4. Check Anthropic dashboard → API usage. Rate limited?

**Manual recovery:**
```bash
npx tsx src/scripts/test-briefing.ts <store_id>
```
This forces a briefing now.

### Loyverse webhook stopped delivering

**Symptom:** No new transactions appearing in Supabase despite sales
happening.

**Triage:**
1. Loyverse dashboard → Integrations → Webhooks → check status.
2. `/api/webhooks/loyverse` — Vercel logs for any 4xx/5xx.
3. Webhook signature verification failing? Check secret matches.

**Manual recovery:**
```bash
# Pull last 24 hours of transactions
npx tsx src/scripts/loyverse-sync.ts <store_id> --since 24h
```

### Spending alarm

**Symptom:** Anthropic or OpenAI cost spike.

**Triage:**
1. Anthropic console → Usage → look for unusual day.
2. Most common culprit: a sub-agent in a retry loop. Check Inngest for
   stuck/looping functions.
3. Second most common: a malformed prompt that's generating very long
   outputs. Look at the `briefings` table for unusually long transcripts.

**Mitigation:** Inngest has concurrency limits on each function. Reduce
the limit on the offending function temporarily, then debug.

### A customer reports the GM said something weird

**Triage:**
1. `conversations` table — find the exact exchange.
2. `events` table — find the underlying data the GM was reasoning over.
3. Replay locally:
   ```bash
   npx tsx src/scripts/replay-conversation.ts <conversation_id>
   ```
4. If the output is wrong because of bad data, fix the data and add a
   guard.
5. If the output is wrong because of the prompt, fix the prompt and add
   the failing input to the fixture test set.

---

## Cost dashboard

Check monthly:

- **Anthropic** — console.anthropic.com → Usage. Should be <$30/month
  per active customer.
- **OpenAI** — platform.openai.com → Usage. Should be <$5/month per
  active customer.
- **Supabase** — Project → Reports → Usage. Watch DB size and egress.
- **Vercel** — Settings → Usage. Should be near-zero on Hobby.
- **Inngest** — Dashboard → Billing → Usage.

If any number is more than 2x what's expected, treat it as an incident
and find out why before paying.

---

## Schema migrations — the careful path

1. Write migration to `supabase/migrations/NNNN_description.sql`.
2. Test locally on a Supabase free project with a copy of prod data.
3. Take a manual backup of production before applying:
   ```bash
   gh workflow run backup.yml
   ```
4. Apply via Supabase Studio SQL editor.
5. Verify with a sanity query.
6. Update `docs/DATA.md` if schema reference changed.
7. Commit.

Never run a migration directly against prod from a script. Always go
through the Studio so you see what happened.
