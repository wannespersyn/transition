import { NextRequest, NextResponse } from "next/server";
import { parseAppleHealthExport } from "@/lib/parser";
import { withDatabaseClient } from "@/lib/db";
import type { DailyMetricRow, WorkoutRow } from "@/lib/parser";

export const runtime = "nodejs";
export const maxDuration = 300;

const INSERT_BATCH_SIZE = 500;

// POST the raw export.xml file as the request body (not multipart/form-data)
// so it can be streamed straight into the SAX parser without buffering the
// whole ~200MB+ file in memory first, e.g.:
//   curl -X POST --data-binary @export.xml http://localhost:3000/api/upload
export async function POST(request: NextRequest) {
  if (!request.body) {
    return NextResponse.json(
      { error: "Request body is empty. POST the raw export.xml file as the request body." },
      { status: 400 }
    );
  }

  let result;
  try {
    result = await parseAppleHealthExport(request.body);
  } catch (err) {
    console.error("Failed to parse export.xml", err);
    return NextResponse.json(
      { error: "Failed to parse export.xml", detail: String(err) },
      { status: 400 }
    );
  }

  try {
    await withDatabaseClient(async (client) => {
      await client.query("BEGIN");

      try {
        // Full replace, per build plan §3: every export is a complete history
        // snapshot, so each upload replaces the dataset rather than merging it.
        await client.query("TRUNCATE TABLE daily_metrics, workouts, imports RESTART IDENTITY");

        for (const batch of chunk(result.dailyMetrics, INSERT_BATCH_SIZE)) {
          await insertDailyMetrics(client, batch);
        }

        for (const batch of chunk(result.workouts, INSERT_BATCH_SIZE)) {
          await insertWorkouts(client, batch);
        }

        await client.query(
          "INSERT INTO imports (metric_rows, workout_rows) VALUES ($1, $2)",
          [result.dailyMetrics.length, result.workouts.length]
        );

        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    });
  } catch (error) {
    return fail("Failed to persist import to Neon", error);
  }

  return NextResponse.json({
    ok: true,
    metricRows: result.dailyMetrics.length,
    workoutRows: result.workouts.length,
    recordsSeen: result.recordsSeen,
    recordsMatched: result.recordsMatched,
  });
}

function fail(message: string, error: unknown) {
  console.error(message, error);
  return NextResponse.json({ error: message, detail: String(error) }, { status: 500 });
}

async function insertDailyMetrics(client: { query: (text: string, values?: unknown[]) => Promise<unknown> }, batch: DailyMetricRow[]) {
  if (batch.length === 0) return;

  const values: unknown[] = [];
  const placeholders = batch
    .map((row, index) => {
      const offset = index * 5;
      values.push(row.date, row.metric, row.value, row.unit, row.source);
      return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5})`;
    })
    .join(", ");

  await client.query(
    `INSERT INTO daily_metrics (date, metric, value, unit, source) VALUES ${placeholders}`,
    values
  );
}

async function insertWorkouts(client: { query: (text: string, values?: unknown[]) => Promise<unknown> }, batch: WorkoutRow[]) {
  if (batch.length === 0) return;

  const values: unknown[] = [];
  const placeholders = batch
    .map((row, index) => {
      const offset = index * 6;
      values.push(
        row.activity_type,
        row.start_date,
        row.duration_min,
        row.distance_km,
        row.energy_kcal,
        row.source
      );
      return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6})`;
    })
    .join(", ");

  await client.query(
    `INSERT INTO workouts (activity_type, start_date, duration_min, distance_km, energy_kcal, source) VALUES ${placeholders}`,
    values
  );
}

function chunk<T extends DailyMetricRow | WorkoutRow>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}
