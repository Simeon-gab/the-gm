---
description: Create a new additive Supabase migration with the next sequence number.
argument-hint: <short-description-in-kebab-case>
---

Create a new database migration described as `$ARGUMENTS`.

Steps:

1. List `supabase/migrations/` and find the highest existing number.
2. Create `supabase/migrations/NNNN_$ARGUMENTS.sql` where NNNN is the
   next number, zero-padded to 4 digits.
3. The migration MUST be additive only:
   - `create table if not exists ...` for new tables
   - `alter table ... add column if not exists ...` for new columns
   - `create index if not exists ...` for new indexes
   - NEVER `drop`, `truncate`, or destructive `alter`.
   - If a destructive change is genuinely needed, stop and ask.
4. Include RLS enable + storage bucket creation if applicable.
5. Update `docs/DATA.md` to reflect the new schema.
6. Run `npm run typecheck`. If types break, update
   `src/lib/supabase/types.ts` to match.
7. Print clear instructions for me to run the migration manually in
   Supabase Studio.
8. Commit with `feat(db): $ARGUMENTS`.
