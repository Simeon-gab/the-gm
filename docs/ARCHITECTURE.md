# ARCHITECTURE.md — The GM

## Overview

The GM is a Next.js 15 application backed by Supabase (Postgres +
pgvector + Auth + Storage), with Inngest for scheduled and event-driven
jobs, Claude for reasoning, Groq for fast/cheap LLM calls and speech-to-
text, OpenAI for text-to-speech, and the WhatsApp Business Cloud API as
the primary owner and customer interface.

The product is built in **four layers**:

```
┌──────────────────────────────────────────────────────────┐
│  PRESENCE LAYER                                          │
│  WhatsApp (owner + customers) · Web dashboard            │
│  Voice briefings · Voice replies · Text fallback         │
└────────────────────────┬─────────────────────────────────┘
                         │
┌────────────────────────┴─────────────────────────────────┐
│  REASONING LAYER                                         │
│  Orchestrator (Claude Sonnet)                            │
│  ├─ Analyst sub-agent (Claude Haiku / Groq)              │
│  ├─ Customer Intelligence sub-agent                      │
│  ├─ Market Intelligence sub-agent                        │
│  └─ Operations sub-agent                                 │
└────────────────────────┬─────────────────────────────────┘
                         │
┌────────────────────────┴─────────────────────────────────┐
│  MEMORY LAYER                                            │
│  Supabase Postgres (operational tables)                  │
│  pgvector (embeddings: customers, events, intel)         │
│  Supabase Storage (audio briefings)                      │
└────────────────────────┬─────────────────────────────────┘
                         │
┌────────────────────────┴─────────────────────────────────┐
│  SENSING LAYER                                           │
│  Loyverse webhooks (POS)                                 │
│  WhatsApp webhooks (owner + customer messages)           │
│  Scheduled scrapers (competitor prices, news)            │
│  Bank feed (Mono / Plaid — Phase 2)                      │
└──────────────────────────────────────────────────────────┘
```

## The stack — definitive list

| Concern              | Service                       | Tier   | Why                              |
|----------------------|-------------------------------|--------|----------------------------------|
| Frontend & API       | Next.js 15 (App Router)       | Hobby  | Free, fast, Vercel-native        |
| Hosting              | Vercel                        | Hobby  | Free for one project             |
| Database + Auth      | Supabase                      | Free   | 500MB Postgres + pgvector + Auth |
| Reasoning LLM        | Anthropic Claude              | Paid   | Sonnet for orchestration         |
| Fast/cheap LLM       | Groq + Llama                  | Free   | Scrape summaries, classification |
| Embeddings           | OpenAI text-embedding-3-small | Paid   | Cheap, fits Supabase vector(1536)|
| Text-to-speech       | OpenAI TTS                    | Paid   | $0.015/1K chars, no cloning yet  |
| Speech-to-text       | Groq Whisper Large v3         | Free   | Fast, handles African English    |
| Job orchestration    | Inngest                       | Free   | 50K runs/month                   |
| Messaging            | WhatsApp Business Cloud API   | Free   | 1K free conversations/month      |
| POS integration      | Loyverse API                  | Free   | Native API, popular with SMEs    |
| Scraping cron        | GitHub Actions                | Free   | 2K min/month, plenty             |
| Page fetching        | Jina Reader (r.jina.ai)       | Free   | Fast HTML → markdown             |
| Backups              | GitHub private repo + Actions | Free   | Daily pg_dump                    |
| Uptime ping          | GitHub Actions (6h cron)      | Free   | Keeps Supabase from pausing      |

## Cost ceiling — the free-tier discipline

The MVP must run at **≤$50/month total across all customers combined**
until we have at least 3 paying customers. The only paid services in the
MVP are:

- **Anthropic Claude API** — budget ₦15K–₦30K/month at MVP scale (~$10–$20)
- **OpenAI TTS + embeddings** — budget ~$5/month at MVP scale

Everything else stays free. Before adding any new paid service, document
why the free alternative is insufficient and get sign-off.

### Free-tier limits we are operating within

| Service        | Free limit                                  | Our MVP usage  | Headroom |
|----------------|---------------------------------------------|----------------|----------|
| Supabase DB    | 500 MB                                      | ~5 MB/store    | Months   |
| Supabase Storage | 1 GB                                      | ~5 MB/store    | Months   |
| Supabase egress| 5 GB/month                                  | ~50 MB/store   | Massive  |
| Vercel BW      | 100 GB/month                                | <1 GB MVP      | Massive  |
| Inngest        | 50K runs/month                              | ~5K runs total | Massive  |
| WhatsApp BCA   | 1K conversations/month per number           | ~200/store     | Healthy  |
| Groq           | Generous rate limits, no monthly hard cap   | Low            | Healthy  |
| GitHub Actions | 2K min/month                                | <100 min       | Massive  |

### Trip-wires to upgrade

| Service        | Upgrade when…                                          |
|----------------|--------------------------------------------------------|
| Supabase Pro   | DB hits 400 MB OR we have 5+ paying customers          |
| Vercel Pro     | Build minutes or bandwidth pressure (unlikely <50 cust)|
| Inngest Pro    | 40K+ runs/month OR we hit 5-concurrent-step ceiling    |
| ElevenLabs     | 5+ customers willing to pay for voice cloning          |
| Deepgram       | Groq Whisper latency complaints become recurring       |

## Approved dependencies

The following npm packages are explicitly approved. Adding anything else
requires a justification and update to this list.

### Runtime
- `next` — 15.x
- `react` + `react-dom` — 19.x
- `@supabase/supabase-js` — Supabase client
- `@supabase/ssr` — SSR helpers
- `@anthropic-ai/sdk` — Claude SDK
- `ai` + `@ai-sdk/anthropic` — Vercel AI SDK (unified LLM interface)
- `openai` — for TTS and embeddings only (we do not use GPT)
- `groq-sdk` — Groq client
- `inngest` — job orchestration
- `zod` — runtime validation
- `date-fns` — date math
- `date-fns-tz` — timezone-aware date math
- `clsx` + `tailwind-merge` — class utilities

### Dev
- `typescript` — 5.x, strict mode
- `@types/node`
- `@types/react`
- `tsx` — for running TS scripts directly
- `eslint` + `eslint-config-next`
- `prettier`
- `playwright` — for scrapers only (not for testing UI yet)

### Banned / not yet approved
- `axios` — use native `fetch`
- `moment` / `dayjs` — we use date-fns
- `lodash` — write the function yourself, or use a single specific import
- `mongoose` / any ORM other than Supabase's client — Supabase is enough
- Any UI library beyond shadcn/ui — too early to add design system weight

## Data flow — the morning briefing (canonical example)

The morning briefing is the heart of the product. Here's how it flows:

```
1. 06:00 (store timezone)
   Inngest cron fires `morning-briefing.scheduled` event for each
   active store.

2. Inngest function `generateMorningBriefing` runs:
   a. Load store record (timezone, voice, language, owner phone).
   b. Call Analyst agent → "what happened in the last 24 hours?"
      Returns structured data: sales total, top movers, anomalies,
      low stock alerts.
   c. Call Customer Intelligence agent → "any flagged customers?"
      Returns: VIPs not seen recently, at-risk customers, new
      high-value customers.
   d. Call Market Intelligence agent → "what changed overnight?"
      Returns: relevant news, competitor moves, commodity shifts.
   e. Orchestrator (Claude Sonnet) synthesizes a briefing in the
      owner's preferred tone/accent. Output: ~150 words, structured
      as [headline, 3 things to know, 1-2 decisions needed, what I
      handled while you slept].

3. Audio generation:
   a. Briefing text → OpenAI TTS → MP3 buffer.
   b. Upload to Supabase Storage at
      `briefings/{store_id}/{date}.mp3`.
   c. Generate signed URL valid for 7 days.

4. Delivery:
   a. WhatsApp Business API sends voice note to owner's phone.
   b. Followed immediately by text transcript.
   c. Record briefing in `briefings` table with `delivered_at`.

5. Owner replies (optional):
   a. Voice reply → Groq Whisper transcribes.
   b. Text reply → routed directly.
   c. Orchestrator interprets and executes
      (approve reorder, send Mrs. Adebayo a message, etc.).
   d. Confirmation sent back to owner.
```

If any step fails, Inngest retries the step (not the whole function)
with exponential backoff. After 3 retries, an alert is logged to the
`events` table with severity `urgent`.

## Security model

- **RLS on every table.** No table is queryable without auth except
  via the service role key.
- **Service role key** is used only in:
  - Inngest functions (`src/inngest/functions/*`)
  - Webhook handlers (`src/app/api/webhooks/*`)
  - Scripts (`src/scripts/*`)
  Never in browser-facing code, never in client components.
- **Webhook signature verification** is mandatory for Loyverse and
  WhatsApp. Unverified webhooks are dropped with 401.
- **Per-store isolation.** Every query filters by `store_id`. The
  orchestrator never has access to multiple stores' data in the
  same context.
- **Audit log.** Every action the GM takes that affects money,
  inventory, or customer communication is logged to `events` with
  `severity` and full `payload`.

## Environments

- **Local dev:** `npm run dev`, Supabase free project, local Inngest
  dev server.
- **Production:** Vercel deployment, same Supabase project, Inngest
  cloud.
- **Preview:** Vercel preview deployments per branch, shares prod
  Supabase. Acceptable in MVP; revisit at 5+ customers.

There is no staging environment yet. We'll add one when we have ≥5
paying customers and changes start having real blast radius.

## Module boundaries

- `lib/supabase/*` — only thing that imports Supabase clients
- `lib/ai/*` — only thing that imports Anthropic, Groq, OpenAI SDKs
- `lib/voice/*` — TTS and STT, depends on `lib/ai/*` and Supabase
  Storage
- `lib/whatsapp/*` — only thing that calls the WhatsApp Graph API
- `lib/loyverse/*` — only thing that calls Loyverse API
- `inngest/functions/*` — composes from `lib/*` modules

If you find yourself wanting to call WhatsApp from inside the Analyst
agent, stop. Add a tool, return structured data, let the orchestrator
call WhatsApp.
