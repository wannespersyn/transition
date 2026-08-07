"use client";

import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { STATUS_COLOR } from "./status-colors";

export type DailyCalories = {
  date: string;
  label: string;
  kcal: number;
  // Base target plus that day's active energy burned — a hard training day
  // raises the line, a rest day leaves it at the base.
  target: number;
};

// Bars more than this far from that day's target read as "off target"
// (amber) rather than "on target" (green) — a wide-enough band that normal
// day-to-day logging variance doesn't flag every bar.
const OFF_TARGET_BAND = 0.15;

type TooltipPayloadItem = {
  payload: DailyCalories;
};

function ChartTooltip({
  active,
  payload,
}: Readonly<{
  active?: boolean;
  payload?: TooltipPayloadItem[];
}>) {
  if (!active || !payload?.length) return null;
  const { label, kcal, target } = payload[0].payload;
  const delta = kcal - target;

  return (
    <div className="rounded-xl border border-white/10 bg-[#0B0F0E]/95 px-3 py-2.5 shadow-xl">
      <p className="text-xs font-medium text-[#7C8B85]">{label}</p>
      <p className="mt-1 font-mono text-sm font-semibold text-white">{Math.round(kcal)} kcal</p>
      <p className="mt-0.5 text-[11px] text-[#7C8B85]">
        {delta === 0 ? "On target" : `${delta > 0 ? "+" : ""}${Math.round(delta)} kcal vs ${Math.round(target)} target`}
      </p>
    </div>
  );
}

export function CaloriesChart({
  data,
  baseTarget,
}: Readonly<{ data: DailyCalories[]; baseTarget: number }>) {
  const loggedDays = data.filter((d) => d.kcal > 0);
  const avg =
    loggedDays.length > 0
      ? loggedDays.reduce((sum, d) => sum + d.kcal, 0) / loggedDays.length
      : 0;

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">
          Calories In vs Target
        </p>
        <p className="text-sm text-white">
          avg <span className="font-mono font-semibold">{Math.round(avg)}</span> kcal
        </p>
      </div>

      {loggedDays.length === 0 ? (
        <div className="flex h-56 items-center justify-center text-sm text-[#7C8B85]">
          No nutrition data logged yet.
        </div>
      ) : (
        <>
          <div className="mt-5 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} barCategoryGap="34%" margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.07)" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
                  tick={{ fill: "#7C8B85", fontSize: 11 }}
                  interval="preserveStartEnd"
                  dy={8}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#7C8B85", fontSize: 11 }}
                  width={40}
                  tickFormatter={(v: number) => `${Math.round(v / 100) / 10}k`}
                />
                <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} content={<ChartTooltip />} />
                <Bar dataKey="kcal" maxBarSize={18} radius={[3, 3, 0, 0]}>
                  {data.map((d) => (
                    <Cell
                      key={d.date}
                      fill={
                        d.kcal === 0
                          ? "rgba(255,255,255,0.06)"
                          : Math.abs(d.kcal - d.target) / d.target > OFF_TARGET_BAND
                            ? STATUS_COLOR.offTarget
                            : STATUS_COLOR.onTarget
                      }
                    />
                  ))}
                </Bar>
                <Line
                  dataKey="target"
                  type="stepAfter"
                  stroke="rgba(255,255,255,0.35)"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                  activeDot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[#7C8B85]">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_COLOR.onTarget }} />
              Within {Math.round(OFF_TARGET_BAND * 100)}% of target
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_COLOR.offTarget }} />
              Off target
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-3 rounded-full border-t-2 border-dashed border-white/35" />
              Target ({Math.round(baseTarget)} kcal + active energy burned)
            </div>
          </div>
        </>
      )}
    </div>
  );
}
