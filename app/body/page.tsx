import { getBodyCompositionHistory, type BodyMetricPoint } from "@/lib/dashboard-data";
import { StatCard } from "../components/ui/stat-card";
import { MetricTrendChart, type TrendPoint } from "../components/ui/metric-trend-chart";

export const dynamic = "force-dynamic";

const WEIGHT_COLOR = "#C8F169";
const BODY_FAT_COLOR = "#3987e5";
const LEAN_MASS_COLOR = "#199e70";

const dateFormatter = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "2-digit" });

function toSeries(points: BodyMetricPoint[], metric: string): TrendPoint[] {
  return points
    .filter((p) => p.metric === metric)
    .map((p) => ({
      date: p.date,
      label: dateFormatter.format(new Date(`${p.date}T00:00:00Z`)),
      value: p.value,
    }));
}

function latestDetail(series: TrendPoint[], unit: string, decimals: number): string {
  if (series.length === 0) return "No readings yet";
  const latest = series.at(-1)!;
  if (series.length === 1) return `Last recorded ${latest.label}`;
  const previous = series.at(-2)!;
  const delta = latest.value - previous.value;
  const sign = delta >= 0 ? "+" : "";
  return `${sign}${delta.toFixed(decimals)}${unit} since ${previous.label}`;
}

export default async function BodyPage() {
  const points = await getBodyCompositionHistory();

  const weightSeries = toSeries(points, "body_mass_kg");
  const bodyFatSeries = toSeries(points, "body_fat_pct");
  const leanMassSeries = toSeries(points, "lean_mass_kg");
  const bmiSeries = toSeries(points, "bmi");

  // Hume syncs weight and body fat % but not lean mass itself, so every
  // lean-mass point here (if any) is derived as weight × (1 - fat %) —
  // labelled rather than presented as a direct scale reading.
  const leanMassIsDerived = points.some((p) => p.metric === "lean_mass_kg" && p.source === "Derived");
  const leanMassTitle = leanMassIsDerived ? "Lean Mass (derived)" : "Lean Mass";

  const readingCount = new Set(points.map((p) => p.date)).size;

  return (
    <main className="flex-1 p-6">
      <p className="mb-4 text-sm text-[#7C8B85]">
        {readingCount > 0
          ? `${readingCount} reading${readingCount === 1 ? "" : "s"} logged · Body Composition`
          : "No body composition data logged yet"}
      </p>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Weight"
          value={weightSeries.length > 0 ? `${weightSeries.at(-1)!.value.toFixed(1)} kg` : "—"}
          detail={latestDetail(weightSeries, " kg", 1)}
        />
        <StatCard
          label="Body Fat"
          value={bodyFatSeries.length > 0 ? `${bodyFatSeries.at(-1)!.value.toFixed(1)}%` : "—"}
          detail={latestDetail(bodyFatSeries, "%", 1)}
        />
        <StatCard
          label={leanMassTitle}
          value={leanMassSeries.length > 0 ? `${leanMassSeries.at(-1)!.value.toFixed(1)} kg` : "—"}
          detail={latestDetail(leanMassSeries, " kg", 1)}
        />
        <StatCard
          label="BMI"
          value={bmiSeries.length > 0 ? bmiSeries.at(-1)!.value.toFixed(1) : "—"}
          detail={latestDetail(bmiSeries, "", 1)}
        />
      </div>

      <div className="mt-4 rounded-3xl border border-white/10 bg-[#121416] p-6">
        <MetricTrendChart
          title="Weight Trend"
          data={weightSeries}
          unit=" kg"
          color={WEIGHT_COLOR}
          emptyMessage="No weight readings yet."
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-[#121416] p-6">
          <MetricTrendChart
            title="Body Fat %"
            data={bodyFatSeries}
            unit="%"
            color={BODY_FAT_COLOR}
            emptyMessage="No body fat readings yet."
          />
        </div>
        <div className="rounded-3xl border border-white/10 bg-[#121416] p-6">
          <MetricTrendChart
            title={leanMassTitle}
            data={leanMassSeries}
            unit=" kg"
            color={LEAN_MASS_COLOR}
            emptyMessage="No lean mass readings yet."
          />
        </div>
      </div>
    </main>
  );
}
