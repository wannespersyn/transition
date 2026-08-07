import { getDatabasePool } from "@/lib/db";

export interface Insight {
  id: number;
  createdAt: string;
  periodFrom: string;
  periodTo: string;
  summary: string;
}

export async function getLatestInsight(): Promise<Insight | null> {
  const pool = getDatabasePool();
  const result = await pool.query(
    `select id, created_at::text, period_from::text, period_to::text, summary
     from insights
     order by created_at desc
     limit 1`
  );

  const row = result.rows[0] as
    | { id: number; created_at: string; period_from: string; period_to: string; summary: string }
    | undefined;
  if (!row) return null;

  return {
    id: row.id,
    createdAt: row.created_at,
    periodFrom: row.period_from,
    periodTo: row.period_to,
    summary: row.summary,
  };
}

export async function saveInsight(periodFrom: string, periodTo: string, summary: string): Promise<void> {
  const pool = getDatabasePool();
  await pool.query(
    `insert into insights (period_from, period_to, summary) values ($1, $2, $3)`,
    [periodFrom, periodTo, summary]
  );
}
