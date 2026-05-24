---
description: Pick up where the last commit left off. Reads docs, checks roadmap, surfaces next task.
---

You are starting a new work session on The GM.

Do this in order:

1. Read `CLAUDE.md` in full.
2. Read `docs/ROADMAP.md` and identify the current phase.
3. Run `git log --oneline -10` to see the most recent commits.
4. Run `git status` to see if there's uncommitted work.
5. Decide what to work on:
   - If there's uncommitted work, finish that first.
   - Otherwise, pick the next unchecked item in the current phase of
     ROADMAP.md.
6. Present the plan as a numbered list with a clear recommendation.
   State your default and proceed unless I respond.

Do not start coding before presenting the plan.
