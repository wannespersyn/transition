import { getDatabasePool } from "@/lib/db";
import type { DailyMetricRow, WorkoutRow } from "@/lib/parser";
import { applyDuplicateDecisions, type WorkoutWithDuplicateFlag } from "@/lib/workout-dedup";

export interface ImportSummaryRow {
  id: number;
  imported_at: string;
  metric_rows: number | null;
  workout_rows: number | null;
}

export interface DashboardSnapshot {
  fromDate: string;
  toDate: string;
  dailyMetrics: DailyMetricRow[];
  workouts: WorkoutWithDuplicateFlag[];
  latestImport: ImportSummaryRow | null;
}

type DailyMetricRowRecord = {
  date: string;
  metric: string;
  value: number | string;
  unit: string | null;
  source: string | null;
};

type WorkoutRowRecord = {
  activity_type: string;
  start_date: string;
  duration_min: number | string | null;
  distance_km: number | string | null;
  energy_kcal: number | string | null;
  source: string;
};

type ImportRowRecord = {
  id: number;
  imported_at: string;
  metric_rows: number | string | null;
  workout_rows: number | string | null;
};

function toDateString(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function startDateForWindow(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - (days - 1));
  return toDateString(date);
}

function toNumber(value: number | string | null): number | null {
  if (value === null) return null;
  if (typeof value === "number") return value;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export interface BodyMetricPoint {
  date: string;
  metric: string;
  value: number;
  source: string;
}

const BODY_COMPOSITION_METRICS = ["body_mass_kg", "body_fat_pct", "lean_mass_kg", "bmi"];

// Body composition readings (Hume smart scale) are historically sparse —
// as few as 10-20 readings total — so this pulls the full history by
// metric name rather than riding along with the day-windowed snapshot
// query, which would otherwise drag in years of dense daily metrics
// (steps, heart rate) just to reach a handful of weigh-ins.
export async function getBodyCompositionHistory(): Promise<BodyMetricPoint[]> {
  const pool = getDatabasePool();

  const result = await pool.query(
    "select date::text, metric, value::text, source from daily_metrics where metric = any($1::text[]) order by date asc",
    [BODY_COMPOSITION_METRICS]
  );

  return (result.rows as { date: string; metric: string; value: string; source: string | null }[]).map((row) => ({
    date: row.date,
    metric: row.metric,
    value: toNumber(row.value) ?? 0,
    source: row.source ?? "",
  }));
}

const CONNECTIONS_METRICS = [
  "sleep_hours",
  "resting_heart_rate_bpm",
  "calories_in_kcal",
  "active_energy_kcal",
  "basal_energy_kcal",
  "body_mass_kg",
  "protein_g",
  "lean_mass_kg",
];

export interface ConnectionsWorkout {
  start_date: string;
  duration_min: number | null;
}

export interface ConnectionsHistory {
  dailyMetrics: DailyMetricRow[];
  workouts: ConnectionsWorkout[];
}

// Cross-category overlays (sleep vs next-day RHR, calorie balance vs
// weight, ...) need whatever history exists for a handful of specific
// metrics, not a day-windowed slice — same reasoning as
// getBodyCompositionHistory. Workouts have no date filter already, so
// they're pulled in full here too rather than riding along with the
// snapshot's separately-limited query.
export async function getConnectionsHistory(): Promise<ConnectionsHistory> {
  const pool = getDatabasePool();

  const [metricsResult, workoutsResult] = await Promise.all([
    pool.query(
      "select date::text, metric, value::text, unit, source from daily_metrics where metric = any($1::text[]) order by date asc",
      [CONNECTIONS_METRICS]
    ),
    pool.query("select start_date::text, duration_min::text from workouts order by start_date asc"),
  ]);

  const dailyMetrics = (metricsResult.rows as DailyMetricRowRecord[]).map((row) => {
    return {
      date: row.date,
      metric: row.metric,
      value: toNumber(row.value) ?? 0,
      unit: row.unit ?? "",
      source: row.source ?? "",
    } satisfies DailyMetricRow;
  });

  const workouts = (workoutsResult.rows as { start_date: string; duration_min: string | null }[]).map((row) => ({
    start_date: row.start_date,
    duration_min: toNumber(row.duration_min),
  }));

  return { dailyMetrics, workouts };
}

export async function getDashboardSnapshot(days = 30): Promise<DashboardSnapshot> {
  const pool = getDatabasePool();
  const fromDate = startDateForWindow(days);
  const toDate = toDateString(new Date());

  const [metricsResult, workoutsResult, importResult, duplicateDecisionsResult] = await Promise.all([
    pool.query(
      "select date::text, metric, value::text, unit, source from daily_metrics where date >= $1::date order by date desc, metric asc",
      [fromDate]
    ),
    pool.query(
      "select activity_type, start_date::text, duration_min::text, distance_km::text, energy_kcal::text, source from workouts order by start_date desc limit 1000"
    ),
    pool.query(
      "select id, imported_at::text, metric_rows::text, workout_rows::text from imports order by imported_at desc limit 1"
    ),
    pool.query("select pair_key, decision from workout_duplicate_decisions"),
  ]);

  const dailyMetrics = (metricsResult.rows as DailyMetricRowRecord[]).map((row) => {
    return {
      date: row.date,
      metric: row.metric,
      value: toNumber(row.value) ?? 0,
      unit: row.unit ?? "",
      source: row.source ?? "",
    } satisfies DailyMetricRow;
  });

  const rawWorkouts = (workoutsResult.rows as WorkoutRowRecord[]).map((row) => {
    return {
      activity_type: row.activity_type,
      start_date: row.start_date,
      duration_min: toNumber(row.duration_min),
      distance_km: toNumber(row.distance_km),
      energy_kcal: toNumber(row.energy_kcal),
      source: row.source,
    } satisfies WorkoutRow;
  });

  const duplicateDecisions = new Map(
    (duplicateDecisionsResult.rows as { pair_key: string; decision: "duplicate" | "distinct" }[]).map(
      (row) => [row.pair_key, row.decision] as const
    )
  );

  const workouts = applyDuplicateDecisions(rawWorkouts, duplicateDecisions);

  const latestImportRow = importResult.rows[0] as ImportRowRecord | undefined;

  return {
    fromDate,
    toDate,
    dailyMetrics,
    workouts,
    latestImport: latestImportRow
      ? {
          id: latestImportRow.id,
          imported_at: latestImportRow.imported_at,
          metric_rows: toNumber(latestImportRow.metric_rows),
          workout_rows: toNumber(latestImportRow.workout_rows),
        }
      : null,
  };
}