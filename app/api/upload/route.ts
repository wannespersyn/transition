import { NextRequest, NextResponse } from "next/server";
import { parseAppleHealthExport } from "@/lib/parser";
import { getSupabaseAdmin } from "@/lib/supabase";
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

  const supabase = getSupabaseAdmin();

  // Full replace, per build plan §3: every export is a complete history
  // snapshot, so each upload replaces the dataset rather than merging it.
  const { error: deleteMetricsError } = await supabase
    .from("daily_metrics")
    .delete()
    .gte("date", "0001-01-01");
  if (deleteMetricsError) {
    return fail("Failed to clear daily_metrics", deleteMetricsError);
  }

  const { error: deleteWorkoutsError } = await supabase
    .from("workouts")
    .delete()
    .gte("id", 0);
  if (deleteWorkoutsError) {
    return fail("Failed to clear workouts", deleteWorkoutsError);
  }

  for (const batch of chunk(result.dailyMetrics, INSERT_BATCH_SIZE)) {
    const { error } = await supabase.from("daily_metrics").insert(batch);
    if (error) return fail("Failed to insert daily_metrics", error);
  }

  for (const batch of chunk(result.workouts, INSERT_BATCH_SIZE)) {
    const { error } = await supabase.from("workouts").insert(batch);
    if (error) return fail("Failed to insert workouts", error);
  }

  const { error: importError } = await supabase.from("imports").insert({
    metric_rows: result.dailyMetrics.length,
    workout_rows: result.workouts.length,
  });
  if (importError) {
    return fail("Failed to record import", importError);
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

function chunk<T extends DailyMetricRow | WorkoutRow>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}
