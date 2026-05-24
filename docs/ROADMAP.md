# ROADMAP.md — Build plan

Ten-week sprint to a working anchor-customer MVP. Each phase is one or
two weeks. The order is deliberate: data first, intelligence second,
magic third, hardening fourth.

---

## Phase 0 — Repo setup (Day 0)

**Goal:** A working development environment.

- [x] Repo scaffold with all docs
- [x] `.claude/settings.json` with permission rules
- [x] `.env.example` with every required key documented
- [x] GitHub repo created (private)
- [ ] Supabase project created, schema migration run
- [ ] Vercel project linked
- [ ] Inngest account created and connected
- [ ] WhatsApp Business Cloud API set up (test number)
- [ ] Anchor customer's Loyverse access token obtained

**Exit criteria:** `npm run dev` runs locally, `/api/health` returns
`{ status: "ok" }`, deployed preview on Vercel returns the same.

---

## Phase 1 — Loyverse sync (Week 1)

**Goal:** Real data flowing from anchor customer's POS into Supabase.

Build:
- `src/lib/loyverse/client.ts` — typed API client
- `src/lib/loyverse/sync.ts` — full and incremental sync
- `src/app/api/webhooks/loyverse/route.ts` — receipt webhook handler
- `src/inngest/functions/loyverse-sync.ts` — scheduled incremental sync
- `src/scripts/loyverse-backfill.ts` — initial 90-day backfill

Deliverable: Anchor customer's products, customers, suppliers, and
last 90 days of transactions sitting in Supabase, updating in near-real
time as new sales happen.

**Exit criteria:** Open Supabase Studio, see real sales coming in within
60 seconds of being rung up at the store.

---

## Phase 2 — The Analyst (Week 2)

**Goal:** Ask questions of the data, get accurate answers.

Build:
- `src/lib/ai/client.ts` — unified LLM client (Claude + Groq)
- `src/lib/ai/agents/analyst.ts` — analyst sub-agent
- `src/lib/ai/tools/query-transactions.ts` — typed query tool
- `src/lib/ai/tools/query-products.ts`
- `src/app/(dashboard)/dashboard/page.tsx` — minimal chat UI to talk to
  the analyst

Deliverable: A page where Gabriel can type "how did we do yesterday?" or
"what's our best seller this month?" and get accurate answers grounded
in the real data.

**Exit criteria:** Five canned test questions return correct answers.
Token spend per query stays under $0.02.

---

## Phase 3 — Customer Intelligence (Week 3)

**Goal:** The system knows the customers.

Build:
- `src/lib/ai/agents/customer-intel.ts`
- `src/inngest/functions/customer-tiering.ts` — daily 02:00 cron
- `src/lib/ai/tools/embed.ts` — embedding generation
- Customer search UI in dashboard

Deliverable: Daily customer tiering runs automatically. Lapsed and VIP
customers are flagged. Owner can ask "tell me about Mrs. Adebayo" and
get a real summary.

**Exit criteria:** All anchor customer's repeat customers are tiered
correctly. At least one at-risk customer is correctly flagged.

---

## Phase 4 — The Morning Briefing, end-to-end (Weeks 4–5)

**Goal:** The wow moment. Owner gets a real voice briefing at 6:30 AM.

Build:
- `src/lib/voice/tts.ts` — OpenAI TTS wrapper
- `src/lib/voice/storage.ts` — Supabase Storage upload, signed URLs
- `src/lib/whatsapp/client.ts` — Graph API wrapper
- `src/lib/whatsapp/send.ts` — send voice + text messages
- `src/lib/ai/orchestrator.ts` — the persona layer
- `src/inngest/functions/morning-briefing.ts` — the canonical job
- WhatsApp webhook (`src/app/api/webhooks/whatsapp/route.ts`) for replies

Deliverable: At 06:30 store-local time, owner's WhatsApp pings with a
voice note in the chosen voice and a text transcript.

**Exit criteria:** Three consecutive mornings, the briefing arrives on
time, contains correct data, and the owner reports it as useful.

---

## Phase 5 — Voice replies and approvals (Week 6)

**Goal:** Owner can talk back. Decisions get executed.

Build:
- Groq Whisper integration in `src/lib/voice/stt.ts`
- Approval flow in `src/lib/ai/orchestrator.ts`
- Action handlers (approve reorder, send customer message, etc.)

Deliverable: Owner says "Yes, send the reorder to Bashir" via voice
note. The system transcribes, executes, confirms.

**Exit criteria:** Owner approves at least 5 distinct action types via
voice over the course of a week.

---

## Phase 6 — WhatsApp customer ordering (Weeks 7–8)

**Goal:** Customers can order via the store WhatsApp number, GM handles
it end-to-end with owner approval.

Build:
- Customer message intent classifier
- Order parser (items → SKUs → totals)
- Inventory check + reservation
- Owner approval flow
- Customer confirmation messages
- Order logging back into Supabase

Deliverable: A customer texts "do you have 2 bags of rice?" and gets a
real reply with price and delivery options. Owner approves with one tap.

**Exit criteria:** 10 real customer orders complete via WhatsApp without
human intervention beyond owner's one-tap approval.

---

## Phase 7 — Market intelligence (Week 9)

**Goal:** The GM knows what's happening outside the store.

Build:
- `scrapers/competitor/` — 3–5 competitor scrape targets via GitHub
  Actions + Playwright/Jina
- `scrapers/news/` — RSS + Jina Reader pipeline for category-relevant
  news
- `src/lib/ai/agents/market-intel.ts`
- Integration into morning briefing and weekly briefing

Deliverable: Weekly briefing includes "cement prices are going up next
month according to Punch Newspaper" and "Big Box Stores has dropped
rice price by 8%."

**Exit criteria:** At least 3 distinct intel items appear in a single
week's briefings, all verifiably real.

---

## Phase 8 — Weekly + monthly briefings (Week 10)

**Goal:** Strategic-tier output. Owner gets the Sunday sit-down with
their GM.

Build:
- `src/inngest/functions/weekly-briefing.ts`
- `src/inngest/functions/monthly-briefing.ts`
- Longer-form audio (3–5 minutes)
- P&L synthesis, top movers, dead stock, recommended decisions

Deliverable: Sunday 19:00 weekly briefing. First of the month: monthly
strategic briefing.

**Exit criteria:** Owner reports finding at least one new insight per
week from the weekly briefing.

---

## What's deliberately not in the MVP

These come in Phase 2 (months 4–6), after one anchor customer is
addicted and at least one paying customer is on the system:

- In-store kiosk (voice ordering at the counter)
- Camera-based foot traffic
- Phone call handling (Twilio voice)
- Multi-location coordination
- Multi-currency reporting
- Voice cloning with ElevenLabs (we use generic voices in MVP)
- Bank feed integration (Mono/Plaid)
- Native mobile app (web + WhatsApp is enough)

## Definition of "MVP complete"

The MVP is complete when **one anchor customer says, unprompted, "I don't
know how I'd run this store without it."** Everything else is detail.
