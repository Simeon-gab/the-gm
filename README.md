# The GM

An agentic AI operating system for SME retail businesses. The product
gives small business owners a voice-briefed AI general manager that
runs daily operations, handles customer orders on WhatsApp, watches the
market, and reports to the owner in their preferred voice.

> **Status:** MVP under active construction.
> **Stack:** Next.js 15 · Supabase · Claude · Inngest · WhatsApp · Loyverse

---

## For humans new to the repo

Start with these docs in order:

1. **[CLAUDE.md](./CLAUDE.md)** — How Claude Code (the AI engineer) is
   instructed to work on this codebase. Read this even if you are a human.
2. **[docs/PROJECT.md](./docs/PROJECT.md)** — What we are building and why.
3. **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)** — System design and
   stack decisions.
4. **[docs/DATA.md](./docs/DATA.md)** — Database schema and data flows.
5. **[docs/AGENTS.md](./docs/AGENTS.md)** — Agent definitions and prompts.
6. **[docs/ROADMAP.md](./docs/ROADMAP.md)** — Week-by-week build plan.
7. **[docs/RUNBOOK.md](./docs/RUNBOOK.md)** — Operations and debugging.

## Quick start

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env.local
# fill in the keys

# 3. Run the initial migration
# Open Supabase Studio → SQL Editor → paste supabase/migrations/0001_initial.sql

# 4. Seed a test store
npx tsx src/scripts/seed.ts

# 5. Run (in two terminals)
npm run inngest:dev   # terminal 1
npm run dev           # terminal 2

# 6. Verify
curl http://localhost:3000/api/health
# expect: {"status":"ok","stores":1,"timestamp":"..."}
```

## Working with Claude Code

This repo is set up so Claude Code can run autonomously on most tasks.
See `.claude/settings.json` for what's auto-approved and what requires a
manual yes.

To start a session:

```bash
cd the-gm
claude
```

Then ask Claude to read `CLAUDE.md` and pick up where the last commit
left off.

## License

Proprietary. All rights reserved.
