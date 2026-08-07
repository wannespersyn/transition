import { getDashboardSnapshot, type DashboardSnapshot } from "@/lib/dashboard-data";
import { StatCard } from "../components/ui/stat-card";
import { SleepChart, type DailySleep } from "../components/ui/sleep-chart";
import { MetricTrendChart, type TrendPoint } from "../components/ui/metric-trend-chart";

export const dynamic = "force-dynamic";

const DAYS_SHOWN = 30;

// Standard adult sleep guideline (7-9h) — no user-configurable goal exists
// yet, same reasoning as the nutrition/water defaults on the Fuel page.
const SLEEP_TARGET_HOURS = 8;

const RESTING_HR_COLOR = "#3987e5";
const HEART_RATE_COLOR = "#d95926";

const dayFormatter = new Intl.DateTimeFormat("en", { day: "2-digit", month: "short" });

function lastNDates(n: number): string[] {
  return Array.from({ length: n }).map((_, i) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - (n - 1 - i));
    return d.toISOString().slice(0, 10);
  });
}

function average(values: number[]): number {
  return values.length > 0 ? values.reduce((s, v) => s + v, 0) / values.length : 0;
}

function toTrendSeries(dailyMetrics: DashboardSnapshot["dailyMetrics"], metric: string): TrendPoint[] {
  return dailyMetrics
    .filter((m) => m.metric === metric)
    .map((m) => ({
      date: m.date,
      label: dayFormatter.format(new Date(`${m.date}T00:00:00Z`)),
      value: m.value,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function buildRecoveryData(snapshot: DashboardSnapshot) {
  const dates = lastNDates(DAYS_SHOWN);

  const sleepByDate = new Map<string, number>();
  for (const m of snapshot.dailyMetrics) {
    if (m.metric === "sleep_hours") {
      sleepByDate.set(m.date, (sleepByDate.get(m.date) ?? 0) + m.value);
    }
  }

  const dailySleep: DailySleep[] = dates.map((date) => ({
    date,
    label: dayFormatter.format(new Date(`${date}T00:00:00Z`)),
    hours: sleepByDate.get(date) ?? 0,
  }));

  const restingHrSeries = toTrendSeries(snapshot.dailyMetrics, "resting_heart_rate_bpm");
  const heartRateSeries = toTrendSeries(snapshot.dailyMetrics, "heart_rate_avg_bpm");

  const avgSleep = average(dailySleep.filter((d) => d.hours > 0).map((d) => d.hours));
  const avgRestingHr = average(restingHrSeries.map((p) => p.value));

  const loggedDaysCount = new Set([...sleepByDate.keys(), ...restingHrSeries.map((p) => p.date)]).size;

  return { dailySleep, restingHrSeries, heartRateSeries, avgSleep, avgRestingHr, loggedDaysCount };
}

export default async function RecoveryPage() {
  const snapshot = await getDashboardSnapshot(DAYS_SHOWN);
  const { dailySleep, restingHrSeries, heartRateSeries, avgSleep, avgRestingHr, loggedDaysCount } =
    buildRecoveryData(snapshot);

  const latestRestingHr = restingHrSeries.at(-1);

  return (
    <main className="flex-1 p-6">
      <p className="mb-4 text-sm text-[#7C8B85]">
        {loggedDaysCount > 0
          ? `${loggedDaysCount} day${loggedDaysCount === 1 ? "" : "s"} logged · Last ${DAYS_SHOWN} days · Recovery`
          : `No recovery data logged yet · Last ${DAYS_SHOWN} days`}
      </p>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard
          label="Avg Sleep"
          value={avgSleep > 0 ? `${avgSleep.toFixed(1)}h` : "—"}
          detail={`Target ${SLEEP_TARGET_HOURS}h`}
        />
        <StatCard
          label="Resting HR"
          value={latestRestingHr ? `${Math.round(latestRestingHr.value)}` : "—"}
          detail={latestRestingHr ? `Last recorded ${latestRestingHr.label}` : "No readings yet"}
        />
        <StatCard
          label="Avg Resting HR"
          value={avgRestingHr > 0 ? `${Math.round(avgRestingHr)} bpm` : "—"}
          detail={`Across ${restingHrSeries.length} reading${restingHrSeries.length === 1 ? "" : "s"}`}
        />
      </div>

      <div className="mt-4 rounded-3xl border border-white/10 bg-[#121416] p-6">
        <SleepChart data={dailySleep} target={SLEEP_TARGET_HOURS} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-[#121416] p-6">
          <MetricTrendChart
            title="Resting Heart Rate"
            data={restingHrSeries}
            unit=" bpm"
            color={RESTING_HR_COLOR}
            decimals={0}
            emptyMessage="No resting heart rate readings yet."
          />
        </div>
        <div className="rounded-3xl border border-white/10 bg-[#121416] p-6">
          <MetricTrendChart
            title="Heart Rate"
            data={heartRateSeries}
            unit=" bpm"
            color={HEART_RATE_COLOR}
            decimals={0}
            emptyMessage="No heart rate readings yet."
          />
        </div>
      </div>
    </main>
  );
}
