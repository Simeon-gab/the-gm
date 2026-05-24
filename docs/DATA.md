# DATA.md — Data model reference

## Overview

The GM's memory layer is a single Supabase Postgres database. Every table
is scoped by `store_id`, every table has RLS enabled, and every table is
designed to fit comfortably in the 500MB free-tier ceiling for at least
20 stores at production transaction volume.

## Tables — quick reference

| Table              | Purpose                                       | Embedding? |
|--------------------|-----------------------------------------------|------------|
| `stores`           | One row per customer business                 | No         |
| `products`         | SKUs the store sells                          | No         |
| `transactions`     | Every sale at the store                       | No         |
| `customers`        | People who buy from the store                 | Yes        |
| `suppliers`        | Vendors the store buys from                   | No         |
| `purchase_orders`  | Drafted, sent, received POs                   | No         |
| `events`           | The GM's diary — every notable happening      | Yes        |
| `conversations`    | Owner ↔ GM dialogue                           | No         |
| `briefings`        | Audit log of delivered briefings              | No         |
| `market_intel`     | Scraped competitor / news / commodity data    | Yes        |

## Detailed schema

See `supabase/migrations/0001_initial.sql` for the canonical schema. The
short version per table:

### `stores`
The customer record. One row per business we serve.

```
id                  uuid PK
owner_name          text
owner_phone         text unique
owner_email         text
store_name          text
store_type          text   -- supermarket|pharmacy|restaurant|...
timezone            text default 'Africa/Lagos'
briefing_time       time default '06:30:00'
language_preference text default 'en-NG'
tone_preference     text default 'professional_warm'
voice_id            text   -- TTS voice identifier
currency            text default 'NGN'
escalation_threshold numeric default 50000
is_active           boolean default true
created_at          timestamptz
```

### `products`
SKUs as known to us (synced from Loyverse via `external_id`).

```
id              uuid PK
store_id        uuid FK
external_id     text     -- Loyverse product ID
name            text
category        text
cost_price      numeric
sell_price      numeric
current_stock   integer
reorder_point   integer
reorder_quantity integer
supplier_id     uuid FK (nullable)
unit            text
is_active       boolean
last_sold_at    timestamptz
updated_at      timestamptz
```

### `transactions`
Every sale, with line items as JSONB. We do not normalize into a separate
`transaction_items` table because we read transactions whole, and JSONB
saves dozens of joins.

```
id              uuid PK
store_id        uuid FK
external_id     text     -- Loyverse receipt ID
total_amount    numeric
items           jsonb    -- [{product_id, qty, unit_price, total}, ...]
payment_method  text
cashier_name    text
customer_id     uuid FK (nullable)
occurred_at     timestamptz
created_at      timestamptz
```

### `customers`
The customer graph. `tier` is computed by the Customer Intelligence agent
on a daily pass. `embedding` indexes a generated summary of the customer's
history for semantic search ("find customers like Mrs. Adebayo").

```
id           uuid PK
store_id     uuid FK
phone        text
name         text
tier         text default 'new'  -- new|regular|vip|lapsed|at_risk
first_seen   timestamptz
last_seen    timestamptz
total_spent  numeric
visit_count  integer
preferences  jsonb default '{}'
notes        text    -- free-form, GM writes here
embedding    vector(1536)
unique(store_id, phone)
```

### `suppliers`
```
id                uuid PK
store_id          uuid FK
name              text
phone             text
whatsapp          text
email             text
products_supplied text[]
payment_terms     text
lead_time_days    integer
reliability_score numeric
last_order_at     timestamptz
notes             text
```

### `purchase_orders`
```
id          uuid PK
store_id    uuid FK
supplier_id uuid FK
status      text default 'draft'  -- draft|awaiting_approval|sent|received|cancelled
items       jsonb
total_amount numeric
notes       text
drafted_at  timestamptz
approved_at timestamptz
sent_at     timestamptz
received_at timestamptz
```

### `events`
The most important table after `transactions`. The GM writes here whenever
anything notable happens. The orchestrator reads from here to build
briefings. `briefed_at NULL` = still pending notification.

```
id           uuid PK
store_id     uuid FK
event_type   text       -- sale|stockout|low_stock|complaint|new_customer|vip_visit|anomaly|reorder_drafted|...
severity     text       -- routine|notable|urgent
title        text       -- short human-readable
payload      jsonb      -- structured event data
embedding    vector(1536)
occurred_at  timestamptz
briefed_at   timestamptz nullable
resolved_at  timestamptz nullable
```

### `conversations`
Every message between owner and GM, in either direction.

```
id         uuid PK
store_id   uuid FK
role       text       -- owner|gm
content    text
audio_url  text       -- if voice, link in Supabase Storage
created_at timestamptz
```

### `briefings`
Audit log. One row per briefing delivered.

```
id              uuid PK
store_id        uuid FK
briefing_type   text       -- morning|weekly|monthly|alert
transcript      text
audio_url       text
delivered_at    timestamptz
acknowledged_at timestamptz nullable
created_at      timestamptz
```

### `market_intel`
Scraped data from the outside world. `store_id NULL` = global (applies to
all stores). `relevance_score` is set by the Market Intelligence agent
when it associates a piece of intel with a specific store's product mix.

```
id              uuid PK
store_id        uuid FK nullable
intel_type      text       -- competitor_price|commodity_price|news|trend
source          text       -- URL or feed name
title           text
content         text       -- summarized, not raw
relevance_score numeric
embedding       vector(1536)
observed_at     timestamptz
```

## Storage layout

Supabase Storage buckets:

| Bucket       | Purpose                          | Public? |
|--------------|----------------------------------|---------|
| `briefings`  | Daily/weekly audio briefings     | No, signed URLs |
| `voice-notes`| Incoming owner voice notes       | No |
| `receipts`   | Receipt photos from owner        | No |

Path conventions:
- `briefings/{store_id}/{YYYY-MM-DD}-morning.mp3`
- `briefings/{store_id}/{YYYY-MM-DD}-weekly.mp3`
- `voice-notes/{store_id}/{conversation_id}.ogg`
- `receipts/{store_id}/{YYYY-MM-DD}/{uuid}.jpg`

**Retention:** Audio briefings older than 30 days are deleted nightly to
stay under the 1 GB free-tier ceiling. Voice notes are deleted after
transcription (within 1 hour).

## Embeddings strategy

We use `OpenAI text-embedding-3-small` (1536 dimensions, $0.02 per 1M
tokens — effectively free at MVP volume). Embeddings are stored as
`vector(1536)` columns with pgvector.

We embed:

| Source         | Embed when                                    | Used for                       |
|----------------|-----------------------------------------------|--------------------------------|
| Customer       | Tier changes OR notes updated                 | Semantic customer search       |
| Event          | On insert                                     | Briefing synthesis, recall     |
| Market intel   | On insert                                     | "Has anything like this happened before?" |

We do **not** embed transactions or products directly. Those are queried
by SQL. Embeddings are only for unstructured text where similarity matters.

### Vector indexes

```sql
create index on customers using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);
create index on events using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);
create index on market_intel using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);
```

These are created in the initial migration.

## Data flows — the big ones

### Sale happens at the store

```
Cashier rings up sale on Loyverse
  → Loyverse fires `receipts.update` webhook
  → /api/webhooks/loyverse receives, verifies signature
  → Inserts transaction row, decrements product stock
  → If customer is identified, updates customer's last_seen and total_spent
  → If stock drops below reorder_point, inserts low_stock event
  → If transaction is unusual (large discount, weird hour),
    inserts anomaly event
```

### Customer messages the store on WhatsApp

```
Customer sends WhatsApp message to store number
  → Meta fires webhook
  → /api/webhooks/whatsapp receives, verifies signature
  → If voice note: Groq Whisper transcribes
  → Orchestrator classifies intent (order|inquiry|complaint|greeting)
  → For order: parses items, checks inventory, drafts confirmation
  → For inquiry: looks up answer, replies
  → For complaint: detects sentiment, escalates if needed
  → Conversation logged to conversations table
  → Event written if notable (new VIP, complaint, large order)
```

### Daily customer tiering pass

```
Inngest cron at 02:00 store-local time per store
  → Pull all customers with activity in last 60 days
  → Compute: total_spent, visit_count, recency
  → Assign tier:
       VIP        = top 10% by spend AND visited in last 14 days
       Regular    = visited 2+ times in last 30 days
       At risk    = was regular but no visit in 14-21 days
       Lapsed     = was regular but no visit in 21+ days
       New        = first visit in last 14 days
  → Update embedding if tier changed
  → Write event for any customer transitioning to at_risk or VIP
```

### Weekly competitor scrape

```
GitHub Actions cron Sundays 22:00 UTC
  → Reads scrape targets from `scrapers/competitor/targets.yml`
  → Fetches each via Playwright OR Jina Reader
  → Extracts structured prices via Groq + Llama
  → Inserts into market_intel with intel_type='competitor_price'
  → Embeds and scores relevance per store on next briefing pass
```

## Backup and recovery

- **Daily pg_dump** via GitHub Actions to a private repo, retained 14 days.
- **Manual snapshot** before any non-trivial schema migration.
- **No point-in-time recovery** on free tier. We accept up to 24 hours
  of data loss in the worst case. This is documented to customers.

When we have 5+ paying customers, this becomes unacceptable and we
upgrade to Supabase Pro (which includes 7-day PITR).

## Adding a new table

1. Write a new migration file: `supabase/migrations/NNNN_what_it_does.sql`.
2. Include RLS enable + policies in the same migration.
3. Update this file with the new table's purpose and shape.
4. If the table uses embeddings, document what triggers re-embedding.
5. Commit migration and DATA.md update together.

## Changing an existing table

Migrations are **additive only**. To change a table:

1. New column? Add it with a default in a new migration.
2. Renaming? Add new column, dual-write for a release, then drop old in
   a later migration that Gabriel reviews manually.
3. Removing? Mark deprecated in code, stop writing, drop in a separate
   manual cleanup migration after data is safely archived.

Never write a destructive migration without explicit approval.
