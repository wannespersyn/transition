-- Weekly digest insights (build plan §8): a short Claude-generated summary
-- of the past week, produced by the /api/cron/weekly-digest job and shown
-- on the Overview page. One row per digest run, newest read on the page.

create table if not exists insights (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  period_from  date not null,
  period_to    date not null,
  summary      text not null
);

create index if not exists insights_created_at_idx on insights (created_at desc);
