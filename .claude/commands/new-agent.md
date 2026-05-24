---
description: Create a new sub-agent with the standard structure (file, fixture, test).
argument-hint: <agent-name>
---

Create a new sub-agent named `$ARGUMENTS`.

Steps:

1. Read `docs/AGENTS.md` § "When to add a new agent vs a new tool" and
   confirm this should be an agent, not a tool. If you're not sure, ask.
2. Create `src/lib/ai/agents/$ARGUMENTS.ts` with the standard structure:
   - Typed input/output schemas (Zod)
   - One exported function per capability
   - Imports the unified AI client from `@/lib/ai/client`
3. Create `src/lib/ai/agents/__fixtures__/$ARGUMENTS.ts` with at least
   one sample input + expected output shape.
4. Create `src/lib/ai/agents/$ARGUMENTS.test.ts` covering:
   - Schema conformance for the fixture
   - One boundary condition (empty input or missing field)
5. Update `docs/AGENTS.md` to add the new agent to the architecture
   diagram and the capability list.
6. Run `npm run typecheck` and `npm run lint`. Fix anything that fails.
7. Commit with `feat: add $ARGUMENTS sub-agent`.
