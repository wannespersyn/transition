import { getDatabasePool } from "@/lib/db";

// Metric names as stored in daily_metrics.metric — kept as the single source
// of truth for both the tool schemas (lib/assistant-tools.ts) and the system
// prompt (lib/assistant-prompt.ts), so the assistant can never drift from
// what actually exists in the database. See lib/parser.ts RECORD_METRIC_MAP
// for where each one comes from.
export const KNOWN_METRICS = [
  "body_mass_kg",
  "body_fat_pct",
  "lean_mass_kg",
  "bmi",
  "resting_heart_rate_bpm",
  "heart_rate_avg_bpm",
  "active_energy_kcal",
  "basal_energy_kcal",
  "steps",
  "distance_walk_run_km",
  "distance_cycling_km",
  "calories_in_kcal",
  "protein_g",
  "carbs_g",
  "fat_g",
  "water_ml",
  "sleep_hours",
] as const;

export type KnownMetric = (typeof KNOWN_METRICS)[number];

export interface MetricPoint {
  date: string;
  metric: string;
  value: number;
  unit: string | null;
  source: string | null;
}

export interface WorkoutEntry {
  activity_type: string;
  start_date: string;
  duration_min: number | null;
  distance_km: number | null;
  energy_kcal: number | null;
  source: string;
}

export interface CorrelationPoint {
  date: string;
  a: number;
  b: number;
}

export interface CorrelationResult {
  metricA: string;
  metricB: string;
  from: string;
  to: string;
  n: number;
  correlation: number | null;
  points: CorrelationPoint[];
}

function toNumber(value: number | string | null): number | null {
  if (value === null) return null;
  if (typeof value === "number") return value;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Daily values for one metric between two dates (inclusive), oldest first. */
export async function getMetricTrend(metric: string, from: string, to: string): Promise<MetricPoint[]> {
  const pool = getDatabasePool();
  const result = await pool.query(
    `select date::text, metric, value::text, unit, source
     from daily_metrics
     where metric = $1 and date >= $2::date and date <= $3::date
     order by date asc`,
    [metric, from, to]
  );

  return (result.rows as { date: string; metric: string; value: string; unit: string | null; source: string | null }[]).map(
    (row) => ({
      date: row.date,
      metric: row.metric,
      value: toNumber(row.value) ?? 0,
      unit: row.unit,
      source: row.source,
    })
  );
}

/** Most recent recorded value for a metric, or null if it has never been logged. */
export async function getLatestValue(metric: string): Promise<MetricPoint | null> {
  const pool = getDatabasePool();
  const result = await pool.query(
    `select date::text, metric, value::text, unit, source
     from daily_metrics
     where metric = $1
     order by date desc
     limit 1`,
    [metric]
  );

  const row = result.rows[0] as { date: string; metric: string; value: string; unit: string | null; source: string | null } | undefined;
  if (!row) return null;

  return {
    date: row.date,
    metric: row.metric,
    value: toNumber(row.value) ?? 0,
    unit: row.unit,
    source: row.source,
  };
}

/** Workouts starting between two dates (inclusive), oldest first. */
export async function getWorkouts(from: string, to: string): Promise<WorkoutEntry[]> {
  const pool = getDatabasePool();
  const result = await pool.query(
    `select activity_type, start_date::text, duration_min::text, distance_km::text, energy_kcal::text, source
     from workouts
     where start_date >= $1::date and start_date < ($2::date + interval '1 day')
     order by start_date asc`,
    [from, to]
  );

  return (
    result.rows as {
      activity_type: string;
      start_date: string;
      duration_min: string | null;
      distance_km: string | null;
      energy_kcal: string | null;
      source: string;
    }[]
  ).map((row) => ({
    activity_type: row.activity_type,
    start_date: row.start_date,
    duration_min: toNumber(row.duration_min),
    distance_km: toNumber(row.distance_km),
    energy_kcal: toNumber(row.energy_kcal),
    source: row.source,
  }));
}

function pearsonCorrelation(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 2) return null;

  const meanX = xs.reduce((sum, v) => sum + v, 0) / n;
  const meanY = ys.reduce((sum, v) => sum + v, 0) / n;

  let numerator = 0;
  let denomX = 0;
  let denomY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    numerator += dx * dy;
    denomX += dx * dx;
    denomY += dy * dy;
  }

  const denominator = Math.sqrt(denomX * denomY);
  return denominator === 0 ? null : numerator / denominator;
}

/**
 * Pearson correlation between two metrics on days where both were logged.
 * Days where only one metric has a value are dropped rather than treated as 0.
 */
export async function getCorrelation(
  metricA: string,
  metricB: string,
  from: string,
  to: string
): Promise<CorrelationResult> {
  const [aPoints, bPoints] = await Promise.all([
    getMetricTrend(metricA, from, to),
    getMetricTrend(metricB, from, to),
  ]);

  const bByDate = new Map(bPoints.map((p) => [p.date, p.value]));
  const points: CorrelationPoint[] = [];
  for (const p of aPoints) {
    const bValue = bByDate.get(p.date);
    if (bValue !== undefined) points.push({ date: p.date, a: p.value, b: bValue });
  }

  return {
    metricA,
    metricB,
    from,
    to,
    n: points.length,
    correlation: pearsonCorrelation(
      points.map((p) => p.a),
      points.map((p) => p.b)
    ),
    points,
  };
}
