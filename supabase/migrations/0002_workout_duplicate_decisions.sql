-- Strava/Garmin duplicate handling (build plan §7).
-- Possible duplicates are flagged at query time (see lib/workout-dedup.ts),
-- never silently dropped. This table stores the user's confirm/dismiss
-- choice per flagged pair so a pair isn't re-flagged on every import.

create table if not exists workout_duplicate_decisions (
  pair_key    text primary key,
  decision    text not null check (decision in ('duplicate', 'distinct')),
  decided_at  timestamptz not null default now()
);
