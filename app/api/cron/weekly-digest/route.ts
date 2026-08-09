import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { getMetricTrend, getWorkouts, KNOWN_METRICS } from "@/lib/ai-tools";
import { saveInsight } from "@/lib/insights";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = "gemini-flash-latest";

const DIGEST_SYSTEM_PROMPT = `You write a short weekly digest for a personal training & health dashboard (Transition). The user's current goal is Mallorca 312, a 312 km cycling event. You will be given the past week's metric and workout data as JSON — base the digest only on that data, never invent numbers. You signal patterns, you do not give medical advice or diagnoses. Write 2-4 short sentences: what happened this week, and any pattern worth flagging (a notable trend, an outlier, or a gap in logging). If nothing stands out, say so plainly instead of manufacturing a signal. Respond in Dutch.`;

function toDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) throw new Error("Missing CRON_SECRET env var.");
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Missing GEMINI_API_KEY env var.");
  }

  const to = new Date();
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - 6);
  const periodFrom = toDateString(from);
  const periodTo = toDateString(to);

  const [metricEntries, workouts] = await Promise.all([
    Promise.all(KNOWN_METRICS.map(async (metric) => [metric, await getMetricTrend(metric, periodFrom, periodTo)] as const)),
    getWorkouts(periodFrom, periodTo),
  ]);

  const metrics = Object.fromEntries(metricEntries.filter(([, points]) => points.length > 0));

  const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const response = await client.models.generateContent({
    model: MODEL,
    contents: `Data for ${periodFrom} to ${periodTo}:\n\nmetrics: ${JSON.stringify(metrics)}\n\nworkouts: ${JSON.stringify(workouts)}`,
    config: { systemInstruction: DIGEST_SYSTEM_PROMPT },
  });

  const summary = response.text?.trim() ?? "";
  if (!summary) {
    return NextResponse.json({ error: "Assistant returned no summary." }, { status: 500 });
  }

  await saveInsight(periodFrom, periodTo, summary);

  return NextResponse.json({ ok: true, periodFrom, periodTo });
}
