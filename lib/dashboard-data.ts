import { getSupabaseAdmin } from "@/lib/supabase";
import type { DailyMetricRow, WorkoutRow } from "@/lib/parser";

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
  workouts: WorkoutRow[];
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

export async function getDashboardSnapshot(days = 30): Promise<DashboardSnapshot> {
  const supabase = getSupabaseAdmin();
  const fromDate = startDateForWindow(days);
  const toDate = toDateString(new Date());

  const [metricsResult, workoutsResult, importResult] = await Promise.all([
    supabase
      .from("daily_metrics")
      .select("date, metric, value, unit, source")
      .gte("date", fromDate)
      .order("date", { ascending: false })
      .order("metric", { ascending: true }),
    supabase
      .from("workouts")
      .select("activity_type, start_date, duration_min, distance_km, energy_kcal, source")
      .order("start_date", { ascending: false })
      .limit(25),
    supabase
      .from("imports")
      .select("id, imported_at, metric_rows, workout_rows")
      .order("imported_at", { ascending: false })
      .limit(1),
  ]);

  if (metricsResult.error) {
    throw new Error(`Failed to load daily metrics: ${metricsResult.error.message}`);
  }

  if (workoutsResult.error) {
    throw new Error(`Failed to load workouts: ${workoutsResult.error.message}`);
  }

  if (importResult.error) {
    throw new Error(`Failed to load imports: ${importResult.error.message}`);
  }

  const dailyMetrics = (metricsResult.data ?? []).map((row) => {
    const metricRow = row as DailyMetricRowRecord;
    return {
      date: metricRow.date,
      metric: metricRow.metric,
      value: toNumber(metricRow.value) ?? 0,
      unit: metricRow.unit ?? "",
      source: metricRow.source ?? "",
    } satisfies DailyMetricRow;
  });

  const workouts = (workoutsResult.data ?? []).map((row) => {
    const workoutRow = row as WorkoutRowRecord;
    return {
      activity_type: workoutRow.activity_type,
      start_date: workoutRow.start_date,
      duration_min: toNumber(workoutRow.duration_min),
      distance_km: toNumber(workoutRow.distance_km),
      energy_kcal: toNumber(workoutRow.energy_kcal),
      source: workoutRow.source,
    } satisfies WorkoutRow;
  });

  const latestImportRow = importResult.data?.[0] as ImportRowRecord | undefined;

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