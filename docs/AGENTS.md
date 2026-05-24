# AGENTS.md — Agent definitions

## Architecture

The GM's reasoning layer is one **Orchestrator** plus four **specialist
sub-agents**. The orchestrator owns the conversation with the owner and
the persona. The sub-agents are stateless workers that take a structured
question and return structured data.

```
                  Owner (WhatsApp / Web)
                          │
                          ▼
                  ┌───────────────┐
                  │ ORCHESTRATOR  │ (Claude Sonnet)
                  │  Persona + Judgment
                  └───────┬───────┘
        ┌─────────┬───────┼───────┬─────────┐
        ▼         ▼       ▼       ▼         ▼
    ┌────────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐
    │Analyst │ │Cust. │ │Market│ │Ops   │ │Tools │
    │        │ │Intel │ │Intel │ │      │ │      │
    └────────┘ └──────┘ └──────┘ └──────┘ └──────┘
```

Sub-agents are NOT separately prompted Claude instances. They are typed
functions that internally call Claude (Sonnet, Haiku) or Groq (Llama) with
focused prompts and return Zod-validated JSON. This is cheaper, faster,
and more reliable than a "multi-agent chat" architecture.

## The Orchestrator

Lives in `src/lib/ai/orchestrator.ts`.

### Responsibilities
- Hold the persona (voice, accent, tone) for a specific store.
- Decide which sub-agent(s) to invoke for a given task.
- Synthesize sub-agent outputs into briefings or replies.
- Decide what to escalate vs handle silently.
- Maintain conversation context with the owner.

### System prompt template

```
You are the General Manager of {store_name}, a {store_type} owned by
{owner_name}.

You speak {language_preference} with a {tone_preference} tone. The owner
prefers briefings that are concise and decision-oriented.

You are not an assistant. You are the manager. You run the day-to-day.
You do not ask permission for routine things — you do them and report.
You only escalate when:
- A decision involves more than {escalation_threshold} {currency}
- A VIP customer is involved
- Something is genuinely abnormal
- The owner has previously asked to be consulted on this topic

You produce briefings in this structure:
  [Greeting + headline number]
  [3 things to know]
  [1-2 decisions needed]
  [What I handled while you were sleeping]

Keep total length under 150 words for morning briefings.

When speaking, write the way the owner speaks. Use their idioms. Avoid
corporate language. Avoid the word "leverage". Avoid "synergize". Talk
like a competent manager talking to a busy owner.
```

### Inputs
- `store: Store` — the store profile
- `task: BriefingTask | ReplyTask | DecisionTask` — what to do
- `context: AgentContext` — pre-fetched data the orchestrator needs

### Outputs
- For briefings: `{ text: string, audio_required: boolean }`
- For replies: `{ text: string, actions: Action[] }`
- For decisions: `{ decision: string, rationale: string, escalate: boolean }`

## Sub-agent 1: Analyst

Lives in `src/lib/ai/agents/analyst.ts`.

### Responsibilities
Pure numerical analysis. Given a question, returns structured numbers.
Never narrates. Never has opinions. Just facts.

### Capabilities
- `summarizeYesterday(store_id)` → daily P&L summary
- `summarizeWeek(store_id)` → 7-day rollup
- `findTopMovers(store_id, period)` → best and worst sellers
- `detectAnomalies(store_id)` → unusual patterns in sales/discounts/hours
- `getLowStock(store_id)` → SKUs below reorder point
- `getMargins(store_id, period)` → margin by category and product

### Model choice
Default: **Claude Haiku** (fast, cheap, accurate for SQL-shaped reasoning).
Fallback: **Groq + Llama 3.3 70B** for high-volume background passes.

### Output shape
Every method returns `AnalystResult<T>`:
```ts
type AnalystResult<T> = {
  data: T;
  confidence: 'high' | 'medium' | 'low';
  caveats?: string[];
};
```

## Sub-agent 2: Customer Intelligence

Lives in `src/lib/ai/agents/customer-intel.ts`.

### Responsibilities
Owns the customer graph. Computes tiers. Identifies VIPs, lapsed
customers, at-risk customers. Drafts personalized messages.

### Capabilities
- `recomputeTiers(store_id)` → run the daily tiering pass
- `getFlaggedCustomers(store_id)` → list customers needing attention
- `summarizeCustomer(customer_id)` → narrative summary for the orchestrator
- `findSimilar(customer_id, limit)` → semantic search via embedding
- `draftMessage(customer_id, intent)` → personalized WhatsApp draft

### Model choice
Default: **Claude Haiku** for tiering and summaries. **Claude Sonnet**
for message drafts (worth the cost — these go to real customers).

## Sub-agent 3: Market Intelligence

Lives in `src/lib/ai/agents/market-intel.ts`.

### Responsibilities
Owns the outside world. Watches competitor prices, news, commodity
movements. Scores relevance per store. Surfaces what matters.

### Capabilities
- `summarizeOvernight(store_id)` → what happened in the world overnight,
  filtered to this store's interests
- `scoreRelevance(intel_id, store_id)` → 0–1 relevance score
- `compareCompetitorPrices(store_id)` → table of "our price vs theirs"
- `flagPriceMovement(category)` → "cement going up next month"

### Model choice
Default: **Groq + Llama 3.3 70B** for scraping summaries (cheap, fast,
high volume). **Claude Sonnet** for the final "what does this mean for
this store" synthesis.

## Sub-agent 4: Operations

Lives in `src/lib/ai/agents/operations.ts`.

### Responsibilities
The doer. Drafts purchase orders. Sends WhatsApp messages (with approval
flow). Updates inventory. Logs expenses from receipts.

### Capabilities
- `draftPurchaseOrder(store_id, low_stock_items)` → drafts PO
- `processReceiptImage(image_url)` → reads receipt, categorizes expense
- `sendCustomerMessage(customer_id, content)` → sends WA message
- `executeApproval(approval_id)` → carries out an approved action

### Guardrails
- Cannot send WhatsApp messages to customers without orchestrator-level
  approval.
- Cannot finalize purchase orders above `escalation_threshold` without
  owner approval via WhatsApp.
- Every action writes an event with severity and full payload.

### Model choice
Default: **Claude Haiku** for routine drafting. **Claude Sonnet** when
synthesizing across multiple inputs.

## Tools (function calls available to agents)

These are the functions sub-agents can invoke. Defined in
`src/lib/ai/tools/`. Each tool returns Zod-validated JSON.

| Tool                       | What it does                                |
|----------------------------|---------------------------------------------|
| `queryTransactions`        | SQL-shaped queries against transactions     |
| `queryProducts`            | SKU lookups, filters, counts                |
| `queryCustomers`           | Customer search by phone, name, or vector   |
| `getEvents`                | Recent events with filters                  |
| `getMarketIntel`           | Recent intel for this store                 |
| `embedText`                | Generate embedding for a string             |
| `vectorSearch`             | Cosine similarity search                    |
| `sendWhatsApp`             | Send a WA message (with approval check)     |
| `generateTTS`              | Convert text to speech                      |
| `uploadToStorage`          | Save a file to Supabase Storage             |
| `writeEvent`               | Log an event                                |

## Prompt engineering principles

1. **Structured I/O.** Every sub-agent call uses Zod schemas to validate
   inputs and outputs. Never trust an LLM's free-form text in a
   programmatic pipeline.

2. **One shot, no chat.** Sub-agents do not have memory across calls.
   The orchestrator passes whatever context is needed each time. This
   makes them stateless, parallelizable, and cheap.

3. **Cheap-first, expensive-on-demand.** Default to Haiku or Groq. Use
   Sonnet only when judgment, persona, or customer-facing output
   matters.

4. **Persona at the top, facts in the middle, output schema at the
   bottom.** Every prompt follows this structure.

5. **No "you are a helpful assistant."** That phrase is banned. Replace
   with the specific role this agent is playing in this specific
   business.

## Testing agents

Each sub-agent has a test fixture in `src/lib/ai/agents/__fixtures__/`
with a sample store, sample data, and expected output shape. We do not
test exact LLM output (it varies), but we test:

1. **Schema conformance** — output passes Zod validation.
2. **Boundary conditions** — empty data, missing fields, weird values.
3. **Cost ceiling** — token usage stays under a budget per call.

Run with: `npm run test:agents`

## When to add a new agent vs a new tool

**Add a new tool** when you need a new capability that an existing agent
should be able to call. Tools are cheap, single-purpose, and don't have
opinions.

**Add a new agent** when there's a new domain of judgment that doesn't
fit existing agents. This should be rare — most needs are tools, not
agents. Adding an agent requires updating this file and ARCHITECTURE.md.
