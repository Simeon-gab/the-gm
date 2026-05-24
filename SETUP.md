# SETUP.md — Start here

The exact steps to take this repo from cloned to running, in order. None
of these steps need Claude Code yet — these are the manual ones you do
before handing the keys over.

Allocate about 90 minutes the first time. Most of it is waiting for
accounts to be created.

---

## Step 1 — Accounts (no credit cards needed yet)

Open all these in tabs and create accounts:

1. **Supabase** — https://supabase.com → New project (free tier)
   - Project name: `the-gm`
   - Region: closest to your customers (US-East for Dallas, EU-West for Lagos)
   - Database password: generate one, save to a password manager
2. **Vercel** — https://vercel.com → sign in with GitHub
3. **Anthropic** — https://console.anthropic.com → add $5–10 credit
4. **Groq** — https://console.groq.com → free key
5. **OpenAI** — https://platform.openai.com → add $5 credit (only used
   for TTS + embeddings)
6. **Inngest** — https://app.inngest.com → free account
7. **Meta for Developers** — https://developers.facebook.com
   - Create a business app → add WhatsApp product
   - Save the test phone number ID and access token
8. **Loyverse** — https://r.loyverse.com → if your anchor customer is on
   it, get their API token from Integrations → Access tokens

---

## Step 2 — Get the code on GitHub

```bash
# In the repo root
git init
git add .
git commit -m "chore: initial scaffold"

# Create the repo on GitHub (PRIVATE — backups will live here)
gh repo create the-gm --private --source=. --remote=origin --push
```

If you don't have the GitHub CLI, do it via github.com/new instead. The
repo MUST be private.

---

## Step 3 — Configure secrets

### Local `.env.local`

```bash
cp .env.example .env.local
```

Open `.env.local` and fill in every value. Reference for what each one
is in `.env.example`.

### GitHub repository secrets

Repo settings → Secrets and variables → Actions → New repository secret.

Add these (paste values from `.env.local`):

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_DB_URL` (the connection string, found in Supabase →
  Settings → Database → Connection string → URI)

These are used by the keep-alive and backup workflows.

### Vercel environment variables

Vercel → your project → Settings → Environment Variables.

Add every value from `.env.local` (without the `NODE_ENV` line — Vercel
sets that automatically).

Set the scope to Production, Preview, AND Development for each one.

---

## Step 4 — Run the database migration

1. Supabase Studio → SQL Editor → New Query.
2. Open `supabase/migrations/0001_initial.sql` in your editor.
3. Copy the entire file, paste into the SQL editor, run.
4. Verify by clicking Tables (left sidebar). You should see all the
   tables from `docs/DATA.md`.

---

## Step 5 — Install and smoke test

```bash
npm install
npx tsx src/scripts/seed.ts  # creates a test store
npm run dev
```

In another terminal:

```bash
curl http://localhost:3000/api/health
```

You should see:
```json
{"status":"ok","stores":1,"timestamp":"..."}
```

If you see this, the database, env vars, and Next.js are all wired
correctly.

---

## Step 6 — Deploy to Vercel

```bash
# First push if you haven't
git push -u origin main
```

Vercel auto-deploys. Check the deployment URL → `/api/health` returns
the same JSON.

If it doesn't, the env vars in Vercel are wrong. Double-check.

---

## Step 7 — Connect Inngest

1. Inngest dashboard → Apps → Sync new app.
2. URL: `https://<your-vercel-domain>/api/inngest`
3. Sync. You should see the app appear (no functions yet — that's
   expected).

---

## Step 8 — Hand the keys to Claude Code

```bash
claude
```

In Claude Code's first message, paste:

> Read `CLAUDE.md` and `docs/ROADMAP.md`. We're starting Phase 1
> (Loyverse sync). Pick up from there.

Claude Code will read the docs, propose the next concrete task, and
ask for any decisions it needs from you. You only need to step in for
those — everything else is auto-approved per `.claude/settings.json`.

---

## What you do day to day after this

- **`git pull`** at the start of each session to get Claude's commits.
- Watch Claude Code's commits via `git log` or GitHub.
- Approve permission requests on destructive actions.
- Make product decisions when Claude surfaces them.
- Review and merge once a feature is done.

That's it. The system is set up so the path of least resistance is the
right one.
