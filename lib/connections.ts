import type { DailyMetricRow } from "@/lib/parser";

function addDaysToDateString(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function average(values: number[]): number {
  return values.length > 0 ? values.reduce((s, v) => s + v, 0) / values.length : 0;
}

function metricByDate(dailyMetrics: DailyMetricRow[], metric: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const m of dailyMetrics) {
    if (m.metric === metric) map.set(m.date, (map.get(m.date) ?? 0) + m.value);
  }
  return map;
}

// Monday of the ISO week containing `date`.
function isoWeekStart(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const day = d.getUTCDay();
  const diffToMonday = (day === 0 ? -6 : 1) - day;
  d.setUTCDate(d.getUTCDate() + diffToMonday);
  return d.toISOString().slice(0, 10);
}

export interface SleepRhrPoint {
  date: string;
  sleepHours: number;
  rhrDate: string;
  rhrBpm: number;
}

export function pairSleepWithNextDayRhr(dailyMetrics: DailyMetricRow[]): SleepRhrPoint[] {
  const sleepByDate = metricByDate(dailyMetrics, "sleep_hours");
  const rhrByDate = metricByDate(dailyMetrics, "resting_heart_rate_bpm");

  const points: SleepRhrPoint[] = [];
  for (const [date, sleepHours] of sleepByDate) {
    const rhrDate = addDaysToDateString(date, 1);
    const rhrBpm = rhrByDate.get(rhrDate);
    if (rhrBpm !== undefined) points.push({ date, sleepHours, rhrDate, rhrBpm });
  }
  return points.sort((a, b) => a.date.localeCompare(b.date));
}

export interface ShortSleepRhrInsight {
  qualifyingNights: number;
  elevatedCount: number;
  pct: number;
}

// "Elevated" means above the person's own average resting HR across the
// paired nights — there's no clinical baseline to compare against, so this
// is a relative, self-referential signal rather than an absolute one.
export function shortSleepElevatedRhrInsight(
  pairs: SleepRhrPoint[],
  shortSleepThresholdHours = 7
): ShortSleepRhrInsight | null {
  if (pairs.length === 0) return null;
  const baselineRhr = average(pairs.map((p) => p.rhrBpm));
  const shortNights = pairs.filter((p) => p.sleepHours < shortSleepThresholdHours);
  if (shortNights.length === 0) return null;
  const elevatedCount = shortNights.filter((p) => p.rhrBpm > baselineRhr).length;
  return { qualifyingNights: shortNights.length, elevatedCount, pct: (elevatedCount / shortNights.length) * 100 };
}

export interface WeeklyTrainingRhrPoint {
  weekStart: string;
  trainingMinutes: number;
  avgRhr: number;
}

export function pairWeeklyTrainingWithRhr(
  dailyMetrics: DailyMetricRow[],
  workouts: { start_date: string; duration_min: number | null }[]
): WeeklyTrainingRhrPoint[] {
  const rhrByDate = metricByDate(dailyMetrics, "resting_heart_rate_bpm");

  const rhrByWeek = new Map<string, number[]>();
  for (const [date, value] of rhrByDate) {
    const week = isoWeekStart(date);
    if (!rhrByWeek.has(week)) rhrByWeek.set(week, []);
    rhrByWeek.get(week)!.push(value);
  }

  const minutesByWeek = new Map<string, number>();
  for (const w of workouts) {
    const week = isoWeekStart(w.start_date.slice(0, 10));
    minutesByWeek.set(week, (minutesByWeek.get(week) ?? 0) + (w.duration_min ?? 0));
  }

  const points: WeeklyTrainingRhrPoint[] = [];
  for (const [week, rhrValues] of rhrByWeek) {
    points.push({ weekStart: week, trainingMinutes: minutesByWeek.get(week) ?? 0, avgRhr: average(rhrValues) });
  }
  return points.sort((a, b) => a.weekStart.localeCompare(b.weekStart));
}

export interface ProteinLeanMassPoint {
  date: string;
  proteinG: number;
  leanMassKg: number;
}

export function pairProteinWithLeanMass(dailyMetrics: DailyMetricRow[]): ProteinLeanMassPoint[] {
  const proteinByDate = metricByDate(dailyMetrics, "protein_g");
  const leanByDate = metricByDate(dailyMetrics, "lean_mass_kg");

  const points: ProteinLeanMassPoint[] = [];
  for (const [date, leanMassKg] of leanByDate) {
    const proteinG = proteinByDate.get(date);
    if (proteinG !== undefined) points.push({ date, proteinG, leanMassKg });
  }
  return points.sort((a, b) => a.date.localeCompare(b.date));
}

export interface CalorieBalanceWeightPoint {
  date: string;
  nextDate: string;
  netKcal: number;
  weightChangeKg: number;
}

// Pairs same-day calorie balance (in minus active+basal out) with the
// weight change to the *next* logged weigh-in — only where a weight
// reading exists on both ends and calorie balance is fully known for that
// day, so gaps in logging are skipped rather than silently treated as zero.
export function pairCalorieBalanceWithWeightChange(dailyMetrics: DailyMetricRow[]): CalorieBalanceWeightPoint[] {
  const caloriesInByDate = metricByDate(dailyMetrics, "calories_in_kcal");
  const activeByDate = metricByDate(dailyMetrics, "active_energy_kcal");
  const basalByDate = metricByDate(dailyMetrics, "basal_energy_kcal");
  const weightByDate = metricByDate(dailyMetrics, "body_mass_kg");

  const points: CalorieBalanceWeightPoint[] = [];
  for (const [date, weight] of weightByDate) {
    const nextDate = addDaysToDateString(date, 1);
    const nextWeight = weightByDate.get(nextDate);
    const caloriesIn = caloriesInByDate.get(date);
    const caloriesOut = (activeByDate.get(date) ?? 0) + (basalByDate.get(date) ?? 0);
    if (nextWeight === undefined || caloriesIn === undefined || caloriesOut === 0) continue;
    points.push({ date, nextDate, netKcal: caloriesIn - caloriesOut, weightChangeKg: nextWeight - weight });
  }
  return points.sort((a, b) => a.date.localeCompare(b.date));
}
