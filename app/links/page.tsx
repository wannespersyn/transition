import { getConnectionsHistory } from "@/lib/dashboard-data";
import {
  pairSleepWithNextDayRhr,
  shortSleepElevatedRhrInsight,
  pairWeeklyTrainingWithRhr,
  pairProteinWithLeanMass,
  pairCalorieBalanceWithWeightChange,
} from "@/lib/connections";
import { ConnectionScatterChart, type ScatterPoint } from "../components/ui/connection-scatter-chart";

export const dynamic = "force-dynamic";

const SLEEP_COLOR = "#3987e5";
const TRAINING_COLOR = "#d95926";
const PROTEIN_COLOR = "#199e70";
const BALANCE_COLOR = "#C8F169";

const dayFormatter = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "2-digit" });

function fmtDate(date: string): string {
  return dayFormatter.format(new Date(`${date}T00:00:00Z`));
}

export default async function LinksPage() {
  const history = await getConnectionsHistory();

  const sleepRhrPairs = pairSleepWithNextDayRhr(history.dailyMetrics);
  const sleepInsight = shortSleepElevatedRhrInsight(sleepRhrPairs);

  const weeklyTrainingRhr = pairWeeklyTrainingWithRhr(history.dailyMetrics, history.workouts);
  const proteinLeanMass = pairProteinWithLeanMass(history.dailyMetrics);
  const calorieBalanceWeight = pairCalorieBalanceWithWeightChange(history.dailyMetrics);

  const sleepPoints: ScatterPoint[] = sleepRhrPairs.map((p) => ({
    x: p.sleepHours,
    y: p.rhrBpm,
    label: `${fmtDate(p.date)} sleep → ${fmtDate(p.rhrDate)} RHR`,
  }));

  const trainingRhrPoints: ScatterPoint[] = weeklyTrainingRhr.map((p) => ({
    x: p.trainingMinutes / 60,
    y: p.avgRhr,
    label: `Week of ${fmtDate(p.weekStart)}`,
  }));

  const proteinLeanMassPoints: ScatterPoint[] = proteinLeanMass.map((p) => ({
    x: p.proteinG,
    y: p.leanMassKg,
    label: fmtDate(p.date),
  }));

  // Hume doesn't sync lean mass directly — see lib/parser.ts deriveLeanMass —
  // so this overlay is usually built on a derived figure, not a direct
  // scale reading, and the title says so.
  const leanMassIsDerived = history.dailyMetrics.some((m) => m.metric === "lean_mass_kg" && m.source === "Derived");
  const proteinLeanMassTitle = leanMassIsDerived ? "Protein Intake vs Lean Mass (derived)" : "Protein Intake vs Lean Mass";

  const balancePoints: ScatterPoint[] = calorieBalanceWeight.map((p) => ({
    x: p.netKcal,
    y: p.weightChangeKg,
    label: `${fmtDate(p.date)} → ${fmtDate(p.nextDate)}`,
  }));

  return (
    <main className="flex-1 p-6">
      <p className="mb-4 text-sm text-[#7C8B85]">
        Overlays between categories — where the data actually overlaps, honestly sparse where it doesn&apos;t
      </p>

      <div className="rounded-3xl border border-white/10 bg-[#121416] p-6">
        <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#ff8a3d]">Connections Insight</p>
        <p className="mt-3 text-sm text-[#7C8B85]">
          {sleepInsight
            ? `Nights under 7h of sleep were followed by an elevated resting heart rate ${sleepInsight.elevatedCount} of ${sleepInsight.qualifyingNights} time${sleepInsight.qualifyingNights === 1 ? "" : "s"} (${Math.round(sleepInsight.pct)}%).`
            : "Not enough overlapping sleep and resting heart rate data yet to compute this."}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-[#121416] p-6">
          <ConnectionScatterChart
            title="Sleep vs Next-Day Resting Heart Rate"
            xLabel="Sleep"
            yLabel="Resting HR"
            xUnit="h"
            yUnit=" bpm"
            points={sleepPoints}
            color={SLEEP_COLOR}
            emptyMessage={`Not enough overlapping nights yet (have ${sleepPoints.length}, need at least 2).`}
          />
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#121416] p-6">
          <ConnectionScatterChart
            title="Weekly Training Volume vs Resting Heart Rate"
            xLabel="Training"
            yLabel="Avg resting HR"
            xUnit="h"
            yUnit=" bpm"
            points={trainingRhrPoints}
            color={TRAINING_COLOR}
            emptyMessage={`Not enough weeks with both training and resting-HR data yet (have ${trainingRhrPoints.length}, need at least 2).`}
          />
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#121416] p-6">
          <ConnectionScatterChart
            title={proteinLeanMassTitle}
            xLabel="Protein"
            yLabel="Lean mass"
            xUnit="g"
            yUnit=" kg"
            points={proteinLeanMassPoints}
            color={PROTEIN_COLOR}
            emptyMessage="No lean mass readings logged yet — this needs a smart-scale reading with body composition on a day protein was also logged."
          />
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#121416] p-6">
          <ConnectionScatterChart
            title="Calorie Balance vs Weight Change"
            xLabel="Net calories"
            yLabel="Weight change"
            xUnit=" kcal"
            yUnit=" kg"
            points={balancePoints}
            color={BALANCE_COLOR}
            emptyMessage={`Not enough overlapping days yet (have ${balancePoints.length}, need at least 2) — needs calories in, energy out, and weigh-ins on consecutive days.`}
          />
        </div>
      </div>
    </main>
  );
}
