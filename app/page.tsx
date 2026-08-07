import Link from "next/link";
import { getDashboardSnapshot } from "@/lib/dashboard-data";
import { pairSleepWithNextDayRhr, shortSleepElevatedRhrInsight } from "@/lib/connections";
import { getLatestInsight } from "@/lib/insights";
import { StatCard } from "./components/ui/stat-card";
import WeeklyVolumeChart from "./components/ui/weekly-volume-chart";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [snapshot, latestInsight] = await Promise.all([getDashboardSnapshot(30), getLatestInsight()]);

  function latestValue(metric: string) {
    return snapshot.dailyMetrics.find((m) => m.metric === metric)?.value ?? 0;
  }

  function averageValue(metric: string) {
    const vals = snapshot.dailyMetrics.filter((m) => m.metric === metric).map((m) => m.value);
    if (vals.length === 0) return 0;
    return vals.reduce((s, v) => s + v, 0) / vals.length;
  }

  // weekly training volume per day (last 7 days)
  const days = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toISOString().slice(0, 10);
  });

  const workoutsByDate = new Map<string, number>();
  for (const day of days) workoutsByDate.set(day, 0);
  for (const w of snapshot.workouts) {
    const d = w.start_date.slice(0, 10);
    if (workoutsByDate.has(d)) {
      workoutsByDate.set(d, (workoutsByDate.get(d) ?? 0) + (w.duration_min ?? 0));
    }
  }

  const weeklyHours = Array.from(workoutsByDate.values()).reduce((s, m) => s + m, 0) / 60;

  const daysData = days.map((d) => ({ date: d, mins: workoutsByDate.get(d) ?? 0 }));

  const sleepRhrPairs = pairSleepWithNextDayRhr(snapshot.dailyMetrics);
  const sleepInsight = shortSleepElevatedRhrInsight(sleepRhrPairs);

  const nf = new Intl.NumberFormat();

  return (
    <main className="flex-1 text-white p-6">
      <div className="mb-4">
        <p className="text-sm text-[#7C8B85]">Last 30 days · Overview</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Large Steps card spanning two columns and two rows */}
        <div className="col-span-2 row-span-2 rounded-3xl border border-white/10 bg-[#121416] p-6">
          <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">Steps Today</p>
          <p className="mt-4 font-mono text-5xl text-white">{nf.format(latestValue("steps"))}</p>
          <p className="mt-2 text-sm text-[#7C8B85]">{`Average ${Math.round(averageValue("steps"))} steps per day over the last 30 days`}</p>
        </div>

        {/* Small cards */}
        <StatCard
          label="Resting HR"
          value={String(Math.round(latestValue("resting_heart_rate_bpm")))}
          detail={`Average ${Math.round(averageValue("resting_heart_rate_bpm"))} bpm`}
        />

        <StatCard
          label="Weight"
          value={`${(latestValue("body_mass_kg") || 0).toFixed(1)} kg`}
          detail={`Last recorded — source: ${snapshot.dailyMetrics.find((m) => m.metric === "body_mass_kg")?.source ?? "-"}`}
        />
      </div>

      {/* Weekly training volume */}
      <div className="mt-6 grid grid-cols-2 gap-4">
        <div className="col-span-2 rounded-3xl border border-white/10 bg-[#121416] p-6">
          <WeeklyVolumeChart daysData={daysData} totalHours={weeklyHours} />
        </div>
      </div>

      <Link
        href="/links"
        className="mt-2 block rounded-3xl border border-white/10 bg-[#121416] p-6 transition hover:border-white/20"
      >
        <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#FF9B57]">Connections Insight</p>
        <p className="mt-3 text-sm text-[#7C8B85]">
          {sleepInsight
            ? `Nights under 7h were followed by an elevated resting heart rate ${sleepInsight.elevatedCount} of ${sleepInsight.qualifyingNights} time${sleepInsight.qualifyingNights === 1 ? "" : "s"} (${Math.round(sleepInsight.pct)}%). Open Connections to see the full overlay →`
            : "Not enough overlapping sleep and resting heart rate data yet. Open Connections to see what's tracked →"}
        </p>
      </Link>

      {latestInsight && (
        <div className="mt-6 rounded-3xl border border-white/10 bg-[#121416] p-6">
          <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#C8F169]">
            Weekly Insight · {latestInsight.periodFrom} — {latestInsight.periodTo}
          </p>
          <p className="mt-3 whitespace-pre-wrap text-sm text-[#7C8B85]">{latestInsight.summary}</p>
        </div>
      )}

      <Link
        href="/assistant"
        className="mt-6 block rounded-3xl border border-white/10 bg-[#121416] p-6 transition hover:border-white/20"
      >
        <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">Assistant</p>
        <p className="mt-2 text-sm text-[#7C8B85]">Vraag naar trends, correlaties of je trainingsdata →</p>
      </Link>

    </main>
  );
}