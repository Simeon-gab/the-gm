---
description: Commit current changes with a conventional commit message.
---

Commit the current changes.

Steps:

1. Run `git status` and `git diff` to see what changed.
2. Run `npm run typecheck` — fix any errors before committing.
3. Run `npm run lint` — fix any errors before committing.
4. Group changes by intent. If the diff has unrelated changes, split
   into multiple commits.
5. Write a conventional commit message:
   - `feat:` new feature
   - `fix:` bug fix
   - `chore:` deps, config, housekeeping
   - `docs:` docs only
   - `refactor:` no behavior change
6. Run `git add` and `git commit` (NOT `git push`).
7. Show the final commit with `git log -1 --stat`.
