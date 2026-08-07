import { getDashboardSnapshot } from "@/lib/dashboard-data";
import { StatCard } from "../components/ui/stat-card";
import { TrainingVolumeChart, type MonthlyVolume } from "../components/ui/training-volume-chart";
import { DisciplineBreakdownChart } from "../components/ui/discipline-breakdown-chart";
import { WorkoutList } from "../components/ui/workout-list";
import { classifyActivity, type ActivityKey } from "../components/ui/activity-meta";

export const dynamic = "force-dynamic";

const MONTHS_SHOWN = 12;
const RECENT_WORKOUTS_SHOWN = 8;

function emptyTotals(): Record<ActivityKey, number> {
  return { cycling: 0, strength: 0, swim: 0, running: 0, other: 0 };
}

export default async function SportPage() {
  const snapshot = await getDashboardSnapshot(30);
  const workouts = snapshot.workouts;

  const sessions = workouts.length;
  const totalMinutes = workouts.reduce((sum, w) => sum + (w.duration_min ?? 0), 0);
  const totalDistanceKm = workouts.reduce((sum, w) => sum + (w.distance_km ?? 0), 0);
  const totalCalories = workouts.reduce((sum, w) => sum + (w.energy_kcal ?? 0), 0);

  const disciplineTotals = emptyTotals();
  const monthlyTotals = new Map<string, Record<ActivityKey, number>>();

  for (const w of workouts) {
    const key = classifyActivity(w.activity_type);
    const minutes = w.duration_min ?? 0;
    disciplineTotals[key] += minutes;

    const monthKey = w.start_date.slice(0, 7);
    if (!monthlyTotals.has(monthKey)) monthlyTotals.set(monthKey, emptyTotals());
    monthlyTotals.get(monthKey)![key] += minutes;
  }

  const monthFormatter = new Intl.DateTimeFormat("en", { month: "short", year: "2-digit" });

  const monthlyVolume: MonthlyVolume[] = Array.from(monthlyTotals.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-MONTHS_SHOWN)
    .map(([monthKey, totals]) => ({
      key: monthKey,
      label: monthFormatter.format(new Date(`${monthKey}-01T00:00:00Z`)),
      ...totals,
    }));

  const recentWorkouts = workouts.slice(0, RECENT_WORKOUTS_SHOWN);

  const nf = new Intl.NumberFormat();

  return (
    <main className="flex-1 p-6">
      <p className="mb-4 text-sm text-[#7C8B85]">
        {sessions > 0
          ? `${sessions} session${sessions === 1 ? "" : "s"} logged · Training history`
          : "No sessions logged yet"}
      </p>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Training Time"
          value={`${(totalMinutes / 60).toFixed(1)}h`}
          detail={`Across ${sessions} session${sessions === 1 ? "" : "s"}`}
        />
        <StatCard
          label="Avg Session"
          value={sessions > 0 ? `${Math.round(totalMinutes / sessions)}m` : "—"}
          detail="Average duration"
        />
        <StatCard
          label="Distance"
          value={`${nf.format(Math.round(totalDistanceKm))} km`}
          detail="Total covered"
        />
        <StatCard
          label="Energy"
          value={nf.format(Math.round(totalCalories))}
          detail="Kilocalories burned"
        />
      </div>

      <div className="mt-4 rounded-3xl border border-white/10 bg-[#121416] p-6">
        <TrainingVolumeChart data={monthlyVolume} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="rounded-3xl border border-white/10 bg-[#121416] p-6 lg:col-span-2">
          <DisciplineBreakdownChart totals={disciplineTotals} />
        </div>
        <div className="rounded-3xl border border-white/10 bg-[#121416] p-6 lg:col-span-3">
          <WorkoutList workouts={recentWorkouts} />
        </div>
      </div>
    </main>
  );
}
