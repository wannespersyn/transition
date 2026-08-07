-- Transition — initial schema (build plan §5)
-- Each Apple Health export is a full history snapshot, so /api/upload does a
-- full replace of daily_metrics + workouts on every import, not a merge.

create table if not exists daily_metrics (
  date        date not null,
  metric      text not null,
  value       numeric not null,
  unit        text,
  source      text,
  primary key (date, metric)
);

create table if not exists workouts (
  id             bigint generated always as identity primary key,
  activity_type  text not null,
  start_date     timestamptz not null,
  duration_min   numeric,
  distance_km    numeric,
  energy_kcal    numeric,
  source         text not null   -- 'Connect' | 'Strava' | etc — needed for dedup, see §7
);

create table if not exists imports (
  id           bigint generated always as identity primary key,
  imported_at  timestamptz not null default now(),
  metric_rows  integer,
  workout_rows integer
);

create index if not exists daily_metrics_metric_idx on daily_metrics (metric);
create index if not exists workouts_start_date_idx on workouts (start_date);
create index if not exists workouts_activity_type_idx on workouts (activity_type);
