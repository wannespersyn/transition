import { getDashboardSnapshot, type DashboardSnapshot } from "@/lib/dashboard-data";
import { StatCard } from "../components/ui/stat-card";
import { CaloriesChart, type DailyCalories } from "../components/ui/calories-chart";
import { MacroSplitChart } from "../components/ui/macro-split-chart";
import { WaterIntakeChart, type DailyWater } from "../components/ui/water-intake-chart";
import { MACRO_ORDER, type MacroKey } from "../components/ui/macro-meta";

export const dynamic = "force-dynamic";

const DAYS_SHOWN = 30;

// No user-configurable goals exist yet — these are standard reference
// intakes (moderately active adult, ~2400 kcal; EFSA water guideline,
// ~2.5 L/day) used as sensible defaults until goal-setting ships.
const CALORIE_TARGET_KCAL = 2400;
const WATER_TARGET_L = 2.5;

const MACRO_METRIC_KEY: Record<MacroKey, string> = {
  protein: "protein_g",
  carbs: "carbs_g",
  fat: "fat_g",
};

function lastNDates(n: number): string[] {
  return Array.from({ length: n }).map((_, i) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - (n - 1 - i));
    return d.toISOString().slice(0, 10);
  });
}

function emptyMacroTotals(): Record<MacroKey, number> {
  return { protein: 0, carbs: 0, fat: 0 };
}

function average(values: number[]): number {
  return values.length > 0 ? values.reduce((s, v) => s + v, 0) / values.length : 0;
}

function groupNutritionByDate(dailyMetrics: DashboardSnapshot["dailyMetrics"]) {
  const caloriesByDate = new Map<string, number>();
  const waterByDate = new Map<string, number>();
  const activeEnergyByDate = new Map<string, number>();
  const macroDayTotals = new Map<string, Record<MacroKey, number>>();

  for (const m of dailyMetrics) {
    if (m.metric === "calories_in_kcal") {
      caloriesByDate.set(m.date, (caloriesByDate.get(m.date) ?? 0) + m.value);
      continue;
    }
    if (m.metric === "water_ml") {
      waterByDate.set(m.date, (waterByDate.get(m.date) ?? 0) + m.value / 1000);
      continue;
    }
    if (m.metric === "active_energy_kcal") {
      activeEnergyByDate.set(m.date, (activeEnergyByDate.get(m.date) ?? 0) + m.value);
      continue;
    }
    const macroKey = MACRO_ORDER.find((key) => MACRO_METRIC_KEY[key] === m.metric);
    if (macroKey) {
      if (!macroDayTotals.has(m.date)) macroDayTotals.set(m.date, emptyMacroTotals());
      macroDayTotals.get(m.date)![macroKey] += m.value;
    }
  }

  return { caloriesByDate, waterByDate, activeEnergyByDate, macroDayTotals };
}

function buildFuelData(snapshot: DashboardSnapshot) {
  const dates = lastNDates(DAYS_SHOWN);
  const dayFormatter = new Intl.DateTimeFormat("en", { day: "2-digit", month: "short" });
  const { caloriesByDate, waterByDate, activeEnergyByDate, macroDayTotals } = groupNutritionByDate(
    snapshot.dailyMetrics
  );

  const dailyCalories: DailyCalories[] = dates.map((date) => ({
    date,
    label: dayFormatter.format(new Date(`${date}T00:00:00Z`)),
    kcal: caloriesByDate.get(date) ?? 0,
    target: CALORIE_TARGET_KCAL + (activeEnergyByDate.get(date) ?? 0),
  }));

  const dailyWater: DailyWater[] = dates.map((date) => ({
    date,
    label: dayFormatter.format(new Date(`${date}T00:00:00Z`)),
    liters: waterByDate.get(date) ?? 0,
  }));

  const loggedCalorieDays = dailyCalories.filter((d) => d.kcal > 0);
  const avgCalories = average(loggedCalorieDays.map((d) => d.kcal));
  const avgTarget = average(loggedCalorieDays.map((d) => d.target));
  const avgWater = average(dailyWater.filter((d) => d.liters > 0).map((d) => d.liters));

  const macroDayEntries = Array.from(macroDayTotals.values());
  const avgMacros = emptyMacroTotals();
  for (const key of MACRO_ORDER) {
    avgMacros[key] = average(macroDayEntries.map((day) => day[key]));
  }

  const loggedDaysCount = new Set([
    ...caloriesByDate.keys(),
    ...waterByDate.keys(),
    ...macroDayTotals.keys(),
  ]).size;

  return { dailyCalories, dailyWater, avgCalories, avgTarget, avgWater, avgMacros, loggedDaysCount };
}

export default async function FuelPage() {
  const snapshot = await getDashboardSnapshot(DAYS_SHOWN);
  const { dailyCalories, dailyWater, avgCalories, avgTarget, avgWater, avgMacros, loggedDaysCount } =
    buildFuelData(snapshot);

  return (
    <main className="flex-1 p-6">
      <p className="mb-4 text-sm text-[#7C8B85]">
        {loggedDaysCount > 0
          ? `${loggedDaysCount} day${loggedDaysCount === 1 ? "" : "s"} logged · Last ${DAYS_SHOWN} days · Nutrition`
          : `No nutrition data logged yet · Last ${DAYS_SHOWN} days`}
      </p>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard
          label="Avg Calories"
          value={`${Math.round(avgCalories)}`}
          detail={`Avg target ${Math.round(avgTarget)} kcal`}
        />
        <StatCard label="Avg Protein" value={`${Math.round(avgMacros.protein)}g`} detail="Daily average" />
        <StatCard label="Avg Carbs" value={`${Math.round(avgMacros.carbs)}g`} detail="Daily average" />
        <StatCard label="Avg Fat" value={`${Math.round(avgMacros.fat)}g`} detail="Daily average" />
        <StatCard
          label="Avg Water"
          value={`${avgWater.toFixed(1)} L`}
          detail={`Target ${WATER_TARGET_L.toFixed(1)} L`}
        />
      </div>

      <div className="mt-4 rounded-3xl border border-white/10 bg-[#121416] p-6">
        <CaloriesChart data={dailyCalories} baseTarget={CALORIE_TARGET_KCAL} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-[#121416] p-6">
          <MacroSplitChart averages={avgMacros} />
        </div>
        <div className="rounded-3xl border border-white/10 bg-[#121416] p-6">
          <WaterIntakeChart data={dailyWater} target={WATER_TARGET_L} />
        </div>
      </div>
    </main>
  );
}
