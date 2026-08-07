import sax from "sax";

export interface DailyMetricRow {
  date: string; // YYYY-MM-DD
  metric: string;
  value: number;
  unit: string;
  source: string;
}

export interface WorkoutRow {
  activity_type: string;
  start_date: string; // ISO 8601
  duration_min: number | null;
  distance_km: number | null;
  energy_kcal: number | null;
  source: string;
}

export interface ParseResult {
  dailyMetrics: DailyMetricRow[];
  workouts: WorkoutRow[];
  recordsSeen: number;
  recordsMatched: number;
}

type Aggregation = "last" | "avg" | "sum";

interface MetricSpec {
  key: string;
  aggregation: Aggregation;
  unit: string;
  convert: (value: number, sourceUnit: string) => number;
}

// --- unit conversion -------------------------------------------------------

const LB_TO_KG = 0.45359237;
const MI_TO_KM = 1.609344;
const FLOZ_US_TO_ML = 29.5735295625;

function identity(value: number): number {
  return value;
}

function toKg(value: number, unit: string): number {
  if (unit === "lb" || unit === "lbs") return value * LB_TO_KG;
  return value; // already kg (or unknown — assume metric)
}

function toKm(value: number, unit: string): number {
  if (unit === "mi") return value * MI_TO_KM;
  return value; // already km
}

function toMl(value: number, unit: string): number {
  if (unit === "fl-oz-us" || unit === "floz" || unit === "fl_oz_us") {
    return value * FLOZ_US_TO_ML;
  }
  return value; // already mL
}

// HealthKit represents BodyFatPercentage as a 0-1 fraction with unit "%".
function toPercent(value: number): number {
  return value * 100;
}

// --- Record type -> daily_metrics mapping (build plan §4) ------------------

const RECORD_METRIC_MAP: Record<string, MetricSpec> = {
  HKQuantityTypeIdentifierBodyMass: {
    key: "body_mass_kg",
    aggregation: "last",
    unit: "kg",
    convert: toKg,
  },
  HKQuantityTypeIdentifierBodyFatPercentage: {
    key: "body_fat_pct",
    aggregation: "last",
    unit: "%",
    convert: (v) => toPercent(v),
  },
  HKQuantityTypeIdentifierLeanBodyMass: {
    key: "lean_mass_kg",
    aggregation: "last",
    unit: "kg",
    convert: toKg,
  },
  HKQuantityTypeIdentifierBodyMassIndex: {
    key: "bmi",
    aggregation: "last",
    unit: "count",
    convert: identity,
  },
  HKQuantityTypeIdentifierRestingHeartRate: {
    key: "resting_heart_rate_bpm",
    aggregation: "avg",
    unit: "count/min",
    convert: identity,
  },
  HKQuantityTypeIdentifierHeartRate: {
    key: "heart_rate_avg_bpm",
    aggregation: "avg",
    unit: "count/min",
    convert: identity,
  },
  HKQuantityTypeIdentifierActiveEnergyBurned: {
    key: "active_energy_kcal",
    aggregation: "sum",
    unit: "kcal",
    convert: identity,
  },
  HKQuantityTypeIdentifierBasalEnergyBurned: {
    key: "basal_energy_kcal",
    aggregation: "sum",
    unit: "kcal",
    convert: identity,
  },
  HKQuantityTypeIdentifierStepCount: {
    key: "steps",
    aggregation: "sum",
    unit: "count",
    convert: identity,
  },
  HKQuantityTypeIdentifierDistanceWalkingRunning: {
    key: "distance_walk_run_km",
    aggregation: "sum",
    unit: "km",
    convert: toKm,
  },
  HKQuantityTypeIdentifierDistanceCycling: {
    key: "distance_cycling_km",
    aggregation: "sum",
    unit: "km",
    convert: toKm,
  },
  HKQuantityTypeIdentifierDietaryEnergyConsumed: {
    key: "calories_in_kcal",
    aggregation: "sum",
    unit: "kcal",
    convert: identity,
  },
  HKQuantityTypeIdentifierDietaryProtein: {
    key: "protein_g",
    aggregation: "sum",
    unit: "g",
    convert: identity,
  },
  HKQuantityTypeIdentifierDietaryCarbohydrates: {
    key: "carbs_g",
    aggregation: "sum",
    unit: "g",
    convert: identity,
  },
  HKQuantityTypeIdentifierDietaryFatTotal: {
    key: "fat_g",
    aggregation: "sum",
    unit: "g",
    convert: identity,
  },
  HKQuantityTypeIdentifierDietaryWater: {
    key: "water_ml",
    aggregation: "sum",
    unit: "mL",
    convert: toMl,
  },
};

const SLEEP_TYPE = "HKCategoryTypeIdentifierSleepAnalysis";
const SLEEP_METRIC_KEY = "sleep_hours";

// Covers both the legacy single "Asleep" value and the iOS 16+ granular
// sleep stages — all of these count as time asleep, not just time in bed.
const ASLEEP_VALUES = new Set([
  "HKCategoryValueSleepAnalysisAsleep",
  "HKCategoryValueSleepAnalysisAsleepCore",
  "HKCategoryValueSleepAnalysisAsleepDeep",
  "HKCategoryValueSleepAnalysisAsleepREM",
  "HKCategoryValueSleepAnalysisAsleepUnspecified",
]);

const DISTANCE_STAT_TYPES = new Set([
  "HKQuantityTypeIdentifierDistanceWalkingRunning",
  "HKQuantityTypeIdentifierDistanceCycling",
  "HKQuantityTypeIdentifierDistanceSwimming",
]);
const ENERGY_STAT_TYPE = "HKQuantityTypeIdentifierActiveEnergyBurned";

// --- date helpers ------------------------------------------------------

// Apple's export dates look like "2024-01-15 07:30:00 -0500" — already
// expressed in local (device) time with the offset appended. The date
// component before the space IS the local calendar day; no timezone math
// needed to bucket a record onto a day.
const APPLE_DATE_RE =
  /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-]\d{2})(\d{2})$/;

function toIsoString(appleDate: string): string {
  const m = APPLE_DATE_RE.exec(appleDate);
  if (!m) return appleDate;
  const [, date, time, offH, offM] = m;
  return `${date}T${time}${offH}:${offM}`;
}

function localDateOf(appleDate: string): string {
  return appleDate.slice(0, 10);
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

// --- humanize HKWorkoutActivityType -----------------------------------

function humanizeActivityType(raw: string): string {
  const stripped = raw.replace(/^HKWorkoutActivityType/, "");
  return stripped
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");
}

// --- daily_metrics accumulator -----------------------------------------

interface Bucket {
  value: number;
  count: number; // running-mean denominator, only used for "avg"
  ts: number; // ms epoch of the most recent contributing record
  unit: string;
  source: string;
}

class DailyMetricsAccumulator {
  private buckets = new Map<string, Bucket>();

  add(
    date: string,
    metricKey: string,
    aggregation: Aggregation,
    value: number,
    unit: string,
    source: string,
    ts: number
  ) {
    const mapKey = `${date}|${metricKey}`;
    const existing = this.buckets.get(mapKey);

    if (!existing) {
      this.buckets.set(mapKey, { value, count: 1, ts, unit, source });
      return;
    }

    const isNewest = ts >= existing.ts;

    if (aggregation === "sum") {
      existing.value += value;
    } else if (aggregation === "avg") {
      existing.count += 1;
      existing.value += (value - existing.value) / existing.count;
    } else if (isNewest) {
      // "last" — only overwrite the value when this record is chronologically newer.
      existing.value = value;
    }

    if (isNewest) {
      existing.ts = ts;
      existing.source = source;
    }
  }

  toRows(): DailyMetricRow[] {
    const rows: DailyMetricRow[] = [];
    for (const [mapKey, bucket] of this.buckets) {
      const separatorIndex = mapKey.indexOf("|");
      const date = mapKey.slice(0, separatorIndex);
      const metric = mapKey.slice(separatorIndex + 1);
      rows.push({
        date,
        metric,
        value: round(bucket.value),
        unit: bucket.unit,
        source: bucket.source,
      });
    }
    return rows;
  }
}

// --- workout in-progress state ------------------------------------------

interface CurrentWorkout {
  activityType: string;
  startIso: string;
  source: string;
  fallbackDurationMin: number | null;
  fallbackDistanceKm: number | null;
  fallbackEnergyKcal: number | null;
  statsDistanceKm: number;
  statsEnergyKcal: number;
  hasDistanceStats: boolean;
  hasEnergyStats: boolean;
}

function parseNumber(value: string | undefined): number | null {
  if (value === undefined) return null;
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : null;
}

function durationToMinutes(
  duration: string | undefined,
  unit: string | undefined
): number | null {
  const n = parseNumber(duration);
  if (n === null) return null;
  if (unit === "sec") return n / 60;
  if (unit === "hr") return n * 60;
  return n; // "min" or unspecified
}

function startWorkout(attrs: Record<string, string>): CurrentWorkout {
  return {
    activityType: humanizeActivityType(attrs.workoutActivityType ?? "Other"),
    startIso: toIsoString(attrs.startDate ?? ""),
    source: attrs.sourceName ?? "Unknown",
    fallbackDurationMin: durationToMinutes(
      attrs.duration,
      attrs.durationUnit
    ),
    fallbackDistanceKm:
      attrs.totalDistance !== undefined
        ? toKm(parseNumber(attrs.totalDistance) ?? 0, attrs.totalDistanceUnit ?? "km")
        : null,
    fallbackEnergyKcal: parseNumber(attrs.totalEnergyBurned),
    statsDistanceKm: 0,
    statsEnergyKcal: 0,
    hasDistanceStats: false,
    hasEnergyStats: false,
  };
}

function applyWorkoutStatistic(
  workout: CurrentWorkout,
  attrs: Record<string, string>
) {
  const type = attrs.type;
  const sum = parseNumber(attrs.sum);
  if (sum === null || !type) return;

  if (DISTANCE_STAT_TYPES.has(type)) {
    workout.statsDistanceKm += toKm(sum, attrs.unit ?? "km");
    workout.hasDistanceStats = true;
  } else if (type === ENERGY_STAT_TYPE) {
    workout.statsEnergyKcal += sum; // unit is always kcal for this type
    workout.hasEnergyStats = true;
  }
}

function finalizeWorkout(workout: CurrentWorkout): WorkoutRow {
  return {
    activity_type: workout.activityType,
    start_date: workout.startIso,
    duration_min:
      workout.fallbackDurationMin !== null
        ? round(workout.fallbackDurationMin)
        : null,
    distance_km: workout.hasDistanceStats
      ? round(workout.statsDistanceKm)
      : workout.fallbackDistanceKm !== null
        ? round(workout.fallbackDistanceKm)
        : null,
    energy_kcal: workout.hasEnergyStats
      ? round(workout.statsEnergyKcal)
      : workout.fallbackEnergyKcal !== null
        ? round(workout.fallbackEnergyKcal)
        : null,
    source: workout.source,
  };
}

// --- derived metrics -----------------------------------------------------

const DERIVED_SOURCE = "Derived";

// Some HealthKit sources (e.g. Hume) sync body mass and body fat % but not
// lean body mass itself, even though it's fully determined by the other
// two. Where both exist for the same day (and no real lean-mass record was
// already synced), fill it in rather than leaving a gap the source could
// have closed on its own.
function deriveLeanMass(rows: DailyMetricRow[]): DailyMetricRow[] {
  const byDate = new Map<string, { bodyMassKg?: number; bodyFatPct?: number; hasLeanMass?: boolean }>();

  for (const row of rows) {
    if (row.metric !== "body_mass_kg" && row.metric !== "body_fat_pct" && row.metric !== "lean_mass_kg") continue;
    const entry = byDate.get(row.date) ?? {};
    if (row.metric === "body_mass_kg") entry.bodyMassKg = row.value;
    else if (row.metric === "body_fat_pct") entry.bodyFatPct = row.value;
    else entry.hasLeanMass = true;
    byDate.set(row.date, entry);
  }

  const derived: DailyMetricRow[] = [];
  for (const [date, entry] of byDate) {
    if (entry.hasLeanMass || entry.bodyMassKg === undefined || entry.bodyFatPct === undefined) continue;
    derived.push({
      date,
      metric: "lean_mass_kg",
      value: round(entry.bodyMassKg * (1 - entry.bodyFatPct / 100)),
      unit: "kg",
      source: DERIVED_SOURCE,
    });
  }
  return derived;
}

// --- main entry point ----------------------------------------------------

/**
 * Streams an Apple Health `export.xml` body through a SAX parser so we never
 * hold the full DOM (or even all raw records) in memory — only the running
 * per-day aggregates and the (much smaller) workout list. Tested against the
 * ~230MB real-world export shape this schema is designed around.
 */
export async function parseAppleHealthExport(
  body: ReadableStream<Uint8Array>
): Promise<ParseResult> {
  const parser = sax.parser(true, { trim: true });
  const accumulator = new DailyMetricsAccumulator();
  const workouts: WorkoutRow[] = [];
  let currentWorkout: CurrentWorkout | null = null;
  let recordsSeen = 0;
  let recordsMatched = 0;
  // Records nested inside a <Correlation> (e.g. Yazio's "food" entries,
  // which group calories/protein/carbs/fat for one logged item) are exact
  // re-listings of the same samples that also appear as standalone
  // top-level <Record>s elsewhere in the export. Counting both doubles
  // every nutrition total, so nested records are skipped entirely.
  let insideCorrelation = false;

  parser.onerror = (err) => {
    throw err;
  };

  parser.onopentag = (node) => {
    const attrs = node.attributes as Record<string, string>;

    if (node.name === "Correlation") {
      insideCorrelation = true;
    } else if (node.name === "Record") {
      if (insideCorrelation) return;
      recordsSeen++;
      const type = attrs.type;

      if (type === SLEEP_TYPE) {
        if (ASLEEP_VALUES.has(attrs.value ?? "") && attrs.startDate && attrs.endDate) {
          const startMs = Date.parse(toIsoString(attrs.startDate));
          const endMs = Date.parse(toIsoString(attrs.endDate));
          if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
            const hours = (endMs - startMs) / 3_600_000;
            accumulator.add(
              localDateOf(attrs.startDate),
              SLEEP_METRIC_KEY,
              "sum",
              hours,
              "hours",
              attrs.sourceName ?? "Unknown",
              startMs
            );
            recordsMatched++;
          }
        }
        return;
      }

      const spec = type ? RECORD_METRIC_MAP[type] : undefined;
      if (!spec || !attrs.startDate || attrs.value === undefined) return;

      const rawValue = parseNumber(attrs.value);
      if (rawValue === null) return;

      const ts = Date.parse(toIsoString(attrs.startDate));
      if (!Number.isFinite(ts)) return;

      accumulator.add(
        localDateOf(attrs.startDate),
        spec.key,
        spec.aggregation,
        spec.convert(rawValue, attrs.unit ?? ""),
        spec.unit,
        attrs.sourceName ?? "Unknown",
        ts
      );
      recordsMatched++;
    } else if (node.name === "Workout") {
      if (currentWorkout) {
        // Malformed/unclosed previous workout — flush what we had rather
        // than silently dropping it.
        workouts.push(finalizeWorkout(currentWorkout));
      }
      currentWorkout = startWorkout(attrs);
    } else if (node.name === "WorkoutStatistics" && currentWorkout) {
      applyWorkoutStatistic(currentWorkout, attrs);
    }
  };

  parser.onclosetag = (name) => {
    if (name === "Correlation") {
      insideCorrelation = false;
    } else if (name === "Workout" && currentWorkout) {
      workouts.push(finalizeWorkout(currentWorkout));
      currentWorkout = null;
    }
  };

  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8");
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      parser.write(decoder.decode(value, { stream: true }));
    }
    parser.write(decoder.decode());
    parser.close();
  } finally {
    reader.releaseLock();
  }

  const dailyMetrics = accumulator.toRows();

  return {
    dailyMetrics: [...dailyMetrics, ...deriveLeanMass(dailyMetrics)],
    workouts,
    recordsSeen,
    recordsMatched,
  };
}
